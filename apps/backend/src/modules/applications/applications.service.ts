import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  type ApplicationDetailDto,
  type ApplicationDto,
  type ApplicationEventDto,
  type CreateApplicationDto,
  type UpdateApplicationStatusDto,
  eventTypeForStatusChange,
  isAllowedApplicationTransition,
} from '@applypilot/shared-types';
import type {
  Application,
  ApplicationEvent,
  ApplicationStatus,
  DocumentType,
  DocumentVersion,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';

export interface ApplicationListFilters {
  vacancyId?: string;
  status?: ApplicationStatus;
}

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateApplicationDto): Promise<ApplicationDto> {
    await this.requireMembership(userId, dto.vacancyId);

    const resumeVersion = dto.resumeVersionId
      ? await this.requireOwnedVersionOfType(userId, dto.resumeVersionId, 'RESUME')
      : null;
    const coverLetterVersion = dto.coverLetterVersionId
      ? await this.requireOwnedVersionOfType(userId, dto.coverLetterVersionId, 'COVER_LETTER')
      : null;

    // READY only when both documents are linked AND both already approved; else DRAFT.
    const bothApproved =
      resumeVersion?.status === 'APPROVED' && coverLetterVersion?.status === 'APPROVED';
    const currentStatus: ApplicationStatus = bothApproved ? 'READY' : 'DRAFT';
    const documentsLinked = Boolean(resumeVersion || coverLetterVersion);

    const application = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.create({
        data: {
          userId,
          vacancyId: dto.vacancyId,
          resumeVersionId: dto.resumeVersionId ?? null,
          coverLetterVersionId: dto.coverLetterVersionId ?? null,
          currentStatus,
          notes: dto.notes ?? null,
        },
      });
      await tx.applicationEvent.create({
        data: { applicationId: app.id, userId, type: 'CREATED', toStatus: currentStatus },
      });
      if (documentsLinked) {
        await tx.applicationEvent.create({
          data: {
            applicationId: app.id,
            userId,
            type: 'DOCUMENTS_LINKED',
            metadata: {
              resumeVersionId: dto.resumeVersionId ?? null,
              coverLetterVersionId: dto.coverLetterVersionId ?? null,
            } as Prisma.InputJsonValue,
          },
        });
      }
      return app;
    });

    return toApplicationDto(application);
  }

  async list(userId: string, filters: ApplicationListFilters): Promise<ApplicationDto[]> {
    const applications = await this.prisma.application.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(filters.vacancyId ? { vacancyId: filters.vacancyId } : {}),
        ...(filters.status ? { currentStatus: filters.status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return applications.map(toApplicationDto);
  }

  async get(userId: string, id: string): Promise<ApplicationDetailDto> {
    const application = await this.prisma.application.findFirst({
      where: { id, userId, deletedAt: null },
      include: { vacancy: true, resumeVersion: true, coverLetterVersion: true },
    });
    if (!application) throw new NotFoundException('Application not found');
    return toApplicationDetailDto(application);
  }

  async updateStatus(
    userId: string,
    id: string,
    dto: UpdateApplicationStatusDto,
  ): Promise<ApplicationDto> {
    const application = await this.prisma.application.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!application) throw new NotFoundException('Application not found');

    const from = application.currentStatus;
    const to = dto.status;
    if (from === to || !isAllowedApplicationTransition(from, to)) {
      throw new ConflictException({
        code: 'INVALID_STATE_TRANSITION',
        message: `Cannot move application from ${from} to ${to}`,
      });
    }

    const data: Prisma.ApplicationUpdateInput = { currentStatus: to };

    if (to === 'SUBMITTED') {
      const snapshot = await this.buildSubmissionSnapshot(userId, application);
      data.appliedAt = new Date();
      data.submissionSnapshot = snapshot as unknown as Prisma.InputJsonValue;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.update({ where: { id }, data });
      await tx.applicationEvent.create({
        data: {
          applicationId: id,
          userId,
          type: eventTypeForStatusChange(to),
          fromStatus: from,
          toStatus: to,
          note: dto.note ?? null,
        },
      });
      return app;
    });

    return toApplicationDto(updated);
  }

  /**
   * Archive (soft-delete) an application. SUBMITTED applications are never hard
   * deleted; the immutable event timeline and submission snapshot are preserved,
   * the application is only hidden from the active list.
   */
  async archive(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.application.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Application not found');
  }

  async events(userId: string, id: string): Promise<ApplicationEventDto[]> {
    const application = await this.prisma.application.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!application) throw new NotFoundException('Application not found');
    const events = await this.prisma.applicationEvent.findMany({
      where: { applicationId: id },
      orderBy: [{ occurredAt: 'asc' }, { createdAt: 'asc' }],
    });
    return events.map(toApplicationEventDto);
  }

  /** Submitting is a tracker action only: it never regenerates/renders/sends documents. */
  private async buildSubmissionSnapshot(
    userId: string,
    application: Application,
  ): Promise<Record<string, unknown>> {
    if (!application.resumeVersionId) {
      throw new UnprocessableEntityException({
        code: 'APPLICATION_DOCS_NOT_APPROVED',
        message: 'A submitted application requires an approved resume document version',
      });
    }
    const resume = await this.requireOwnedVersionOfType(
      userId,
      application.resumeVersionId,
      'RESUME',
    );
    if (resume.status !== 'APPROVED') {
      throw new UnprocessableEntityException({
        code: 'APPLICATION_DOCS_NOT_APPROVED',
        message: 'The linked resume document version must be approved before submitting',
      });
    }

    let coverLetter: DocumentVersion | null = null;
    if (application.coverLetterVersionId) {
      coverLetter = await this.requireOwnedVersionOfType(
        userId,
        application.coverLetterVersionId,
        'COVER_LETTER',
      );
      if (coverLetter.status !== 'APPROVED') {
        throw new UnprocessableEntityException({
          code: 'APPLICATION_DOCS_NOT_APPROVED',
          message: 'The linked cover letter document version must be approved before submitting',
        });
      }
    }

    return {
      submittedAt: new Date().toISOString(),
      resumeVersionId: resume.id,
      coverLetterVersionId: coverLetter?.id ?? null,
      resume: {
        versionId: resume.id,
        contentHash: resume.contentHash,
        snapshotHash: resume.snapshotHash,
        fileKey: resume.fileKey,
      },
      coverLetter: coverLetter
        ? {
            versionId: coverLetter.id,
            contentHash: coverLetter.contentHash,
            snapshotHash: coverLetter.snapshotHash,
            fileKey: coverLetter.fileKey,
          }
        : null,
    };
  }

  private async requireMembership(userId: string, vacancyId: string): Promise<void> {
    const membership = await this.prisma.userVacancy.findUnique({
      where: { userId_vacancyId: { userId, vacancyId } },
    });
    if (!membership) throw new NotFoundException('Vacancy not found');
  }

  private async requireOwnedVersionOfType(
    userId: string,
    versionId: string,
    expectedType: DocumentType,
  ): Promise<DocumentVersion> {
    const version = await this.prisma.documentVersion.findUnique({
      where: { id: versionId },
      include: { series: true },
    });
    if (!version || version.series.userId !== userId || version.series.deletedAt) {
      throw new NotFoundException('Document version not found');
    }
    if (version.type !== expectedType) {
      throw new UnprocessableEntityException({
        code: 'APPLICATION_DOCUMENT_TYPE_MISMATCH',
        message: `Expected a ${expectedType} document version`,
      });
    }
    return version;
  }
}

function toApplicationDto(application: Application): ApplicationDto {
  return {
    id: application.id,
    vacancyId: application.vacancyId,
    resumeVersionId: application.resumeVersionId,
    coverLetterVersionId: application.coverLetterVersionId,
    currentStatus: application.currentStatus,
    appliedAt: application.appliedAt ? application.appliedAt.toISOString() : null,
    notes: application.notes,
    createdAt: application.createdAt.toISOString(),
  };
}

type ApplicationWithRelations = Application & {
  vacancy: { id: string; title: string | null; company: string | null };
  resumeVersion: DocumentVersion | null;
  coverLetterVersion: DocumentVersion | null;
};

function versionSummary(version: DocumentVersion | null) {
  return version
    ? {
        id: version.id,
        type: version.type,
        version: version.version,
        status: version.status,
        verificationStatus: version.verificationStatus,
      }
    : null;
}

function toApplicationDetailDto(application: ApplicationWithRelations): ApplicationDetailDto {
  return {
    ...toApplicationDto(application),
    vacancy: {
      id: application.vacancy.id,
      title: application.vacancy.title,
      company: application.vacancy.company,
    },
    resumeVersion: versionSummary(application.resumeVersion),
    coverLetterVersion: versionSummary(application.coverLetterVersion),
    submissionSnapshot: application.submissionSnapshot ?? null,
  };
}

function toApplicationEventDto(event: ApplicationEvent): ApplicationEventDto {
  return {
    id: event.id,
    type: event.type,
    fromStatus: event.fromStatus,
    toStatus: event.toStatus,
    note: event.note,
    metadata: event.metadata ?? null,
    occurredAt: event.occurredAt.toISOString(),
  };
}
