import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ValidatorRegistry } from '@applypilot/ai-contracts';
import { hashCanonical } from '@applypilot/ai-contracts';
import type {
  DocumentVersionDto,
  DocumentVersionStatus,
  GenerateCoverLetterDocumentDto,
  GenerateResumeDocumentDto,
  MatchAnalysisV1,
  ParsedResumeContent,
  ResumeDocumentClaim,
  VacancyNormalizedV1,
  VerificationStatus,
} from '@applypilot/shared-types';
import type { DocumentType, Prisma, UserClaim } from '@prisma/client';
import { VALIDATOR_REGISTRY } from '../../infra/ai/ai-validation.module';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { toDocumentVersionDto } from './document.mappers';
import { CoverLetterGeneratorStub } from './generation/cover-letter-generator.stub';
import { ResumeDocumentGeneratorStub } from './generation/resume-document-generator.stub';
import { SourceSnapshotBuilder } from './generation/source-snapshot.builder';

type GenerateDto = GenerateResumeDocumentDto | GenerateCoverLetterDocumentDto;

interface PreparedInputs {
  parsedContent: ParsedResumeContent;
  normalized: VacancyNormalizedV1;
  analysis: MatchAnalysisV1;
  userClaims: UserClaim[];
  snapshot: Record<string, unknown>;
  snapshotHash: string;
}

/** Persistable document content (resume or cover letter) share this claim-bearing shape. */
interface GeneratedContent {
  submittable: boolean;
  claims: ResumeDocumentClaim[];
}

type ContentValidatorKey = 'document-content-resume' | 'document-content-cover-letter';

@Injectable()
export class DocumentGenerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snapshots: SourceSnapshotBuilder,
    private readonly resumeGenerator: ResumeDocumentGeneratorStub,
    private readonly coverLetterGenerator: CoverLetterGeneratorStub,
    @Inject(VALIDATOR_REGISTRY) private readonly validators: ValidatorRegistry,
  ) {}

  async generateResume(
    userId: string,
    dto: GenerateResumeDocumentDto,
  ): Promise<DocumentVersionDto> {
    const prepared = await this.prepare(userId, dto);
    const content = this.resumeGenerator.generate({
      parsed: prepared.parsedContent,
      normalized: prepared.normalized,
      analysis: prepared.analysis,
      userClaims: prepared.userClaims,
      mode: dto.generationMode,
    });
    return this.persist(userId, dto, 'RESUME', 'document-content-resume', content, prepared);
  }

  async generateCoverLetter(
    userId: string,
    dto: GenerateCoverLetterDocumentDto,
  ): Promise<DocumentVersionDto> {
    const prepared = await this.prepare(userId, dto);
    const content = this.coverLetterGenerator.generate({
      parsed: prepared.parsedContent,
      normalized: prepared.normalized,
      analysis: prepared.analysis,
      userClaims: prepared.userClaims,
      mode: dto.generationMode,
    });
    return this.persist(
      userId,
      dto,
      'COVER_LETTER',
      'document-content-cover-letter',
      content,
      prepared,
    );
  }

  /** Owner/eligibility checks + loading the inputs + building the deterministic snapshot. */
  private async prepare(userId: string, dto: GenerateDto): Promise<PreparedInputs> {
    const resume = await this.prisma.resume.findFirst({
      where: { id: dto.resumeId, userId, deletedAt: null },
    });
    if (!resume) throw new NotFoundException('Resume not found');

    const membership = await this.prisma.userVacancy.findUnique({
      where: { userId_vacancyId: { userId, vacancyId: dto.vacancyId } },
      include: { vacancy: true },
    });
    if (!membership) throw new NotFoundException('Vacancy not found');
    const vacancy = membership.vacancy;

    const matchResult = await this.prisma.matchResult.findFirst({
      where: { id: dto.matchResultId, userId },
    });
    if (!matchResult) throw new NotFoundException('Match not found');
    if (matchResult.vacancyId !== dto.vacancyId || matchResult.resumeId !== dto.resumeId) {
      throw new UnprocessableEntityException({
        code: 'MATCH_INPUT_MISMATCH',
        message: 'Match does not reference the given resume and vacancy',
      });
    }
    if (resume.status !== 'PARSED' || !resume.parsedContent) {
      throw new UnprocessableEntityException({
        code: 'RESUME_NOT_PARSED',
        message: 'Resume must be parsed before a document can be generated',
      });
    }
    if (!vacancy.normalized) {
      throw new UnprocessableEntityException({
        code: 'VACANCY_NOT_NORMALIZED',
        message: 'Vacancy requirements must be extracted before generating a document',
      });
    }

    let userClaims: UserClaim[] = [];
    if (dto.userClaimIds && dto.userClaimIds.length > 0) {
      const ids = [...new Set(dto.userClaimIds)];
      userClaims = await this.prisma.userClaim.findMany({
        where: { id: { in: ids }, userId, deletedAt: null },
      });
      if (userClaims.length !== ids.length) throw new NotFoundException('User claim not found');
    }

    const profile = await this.prisma.profile.findFirst({
      where: { userId, deletedAt: null },
      include: { skills: true, experiences: true, educations: true, certifications: true },
    });

    const parsedContent = resume.parsedContent as unknown as ParsedResumeContent;
    const normalized = vacancy.normalized as unknown as VacancyNormalizedV1;
    const analysis = matchResult.analysis as unknown as MatchAnalysisV1;

    const { snapshot, snapshotHash } = this.snapshots.build({
      userId,
      resumeId: dto.resumeId,
      vacancyId: dto.vacancyId,
      matchResultId: dto.matchResultId,
      generationMode: dto.generationMode,
      profile,
      parsedContent,
      normalized,
      matchAnalysis: analysis,
      userClaims,
    });

    return { parsedContent, normalized, analysis, userClaims, snapshot, snapshotHash };
  }

  /** Validate content, derive verification, and append a new version (shared by both document types). */
  private async persist(
    userId: string,
    dto: GenerateDto,
    type: DocumentType,
    validatorKey: ContentValidatorKey,
    content: GeneratedContent,
    prepared: PreparedInputs,
  ): Promise<DocumentVersionDto> {
    const validator = this.validators.get(validatorKey, 1);
    const validated = validator.safeParse(content);
    if (!validated.ok) {
      throw new InternalServerErrorException({
        code: 'DOCUMENT_CONTENT_INVALID',
        message: `Generated content failed ${validatorKey}@1: ${validated.error.detail}`,
      });
    }

    const unverifiedClaims = content.claims
      .filter((c) => c.claimPolicy !== 'CAN_USE_IN_APPLICATION')
      .map((c) => ({ claimId: c.id, provenance: c.provenance, text: c.text }));
    const unverifiedClaimCount = unverifiedClaims.length;

    let status: DocumentVersionStatus;
    let verificationStatus: VerificationStatus;
    if (dto.generationMode === 'ASPIRATIONAL_DRAFT' || unverifiedClaimCount > 0) {
      status = 'NEEDS_REVIEW';
      verificationStatus = 'FAILED';
    } else {
      status = 'DRAFT';
      verificationStatus = 'VERIFIED';
    }

    const contentHash = hashCanonical(content);

    const created = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.generatedDocument.findFirst({
        where: {
          userId,
          type,
          vacancyId: dto.vacancyId,
          matchResultId: dto.matchResultId,
          deletedAt: null,
        },
      });
      const seriesId =
        existing?.id ??
        (
          await tx.generatedDocument.create({
            data: {
              userId,
              type,
              vacancyId: dto.vacancyId,
              matchResultId: dto.matchResultId,
              generationMode: dto.generationMode,
            },
          })
        ).id;

      const last = await tx.documentVersion.findFirst({
        where: { seriesId },
        orderBy: { version: 'desc' },
      });
      const version = (last?.version ?? 0) + 1;

      const documentVersion = await tx.documentVersion.create({
        data: {
          seriesId,
          type,
          version,
          status,
          verificationStatus,
          content: content as unknown as Prisma.InputJsonValue,
          contentHash,
          sourceSnapshot: prepared.snapshot as unknown as Prisma.InputJsonValue,
          snapshotHash: prepared.snapshotHash,
          unverifiedClaimCount,
          unverifiedClaims: unverifiedClaims as unknown as Prisma.InputJsonValue,
          templateKey: type === 'COVER_LETTER' ? 'cover-letter-default' : 'resume-default',
          templateVersion: type === 'COVER_LETTER' ? 'cover-letter@v1' : 'resume@v1',
        },
      });
      await tx.generatedDocument.update({
        where: { id: seriesId },
        data: { currentVersionId: documentVersion.id, generationMode: dto.generationMode },
      });
      return documentVersion;
    });

    return toDocumentVersionDto(created);
  }
}
