import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DocumentGenerationController } from './document-generation.controller';
import { DocumentGenerationService } from './document-generation.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { ClaimPolicyGate } from './generation/claim-policy.gate';
import { CoverLetterGeneratorStub } from './generation/cover-letter-generator.stub';
import { ResumeDocumentGeneratorStub } from './generation/resume-document-generator.stub';
import { SourceSnapshotBuilder } from './generation/source-snapshot.builder';
import { DocumentRenderController } from './rendering/document-render.controller';
import { DocxCoverLetterRenderer } from './rendering/docx-cover-letter.renderer';
import { DocxResumeRenderer } from './rendering/docx-resume.renderer';
import { HtmlCoverLetterRenderer } from './rendering/html-cover-letter.renderer';
import { HtmlResumeRenderer } from './rendering/html-resume.renderer';
import { RenderDocumentService } from './rendering/render-document.service';
import { UserClaimsController } from './user-claims.controller';
import { UserClaimsService } from './user-claims.service';

/**
 * Stage 6B/6C: document persistence, manual user claims, and the deterministic
 * (no-AI) resume document generator + verification/approval gate. No OpenAI, no
 * queue processors, no DOCX/PDF rendering, no downloads — those arrive later.
 */
@Module({
  imports: [AuthModule],
  controllers: [
    UserClaimsController,
    DocumentsController,
    DocumentGenerationController,
    DocumentRenderController,
  ],
  providers: [
    UserClaimsService,
    DocumentsService,
    DocumentGenerationService,
    SourceSnapshotBuilder,
    ClaimPolicyGate,
    ResumeDocumentGeneratorStub,
    CoverLetterGeneratorStub,
    HtmlResumeRenderer,
    DocxResumeRenderer,
    HtmlCoverLetterRenderer,
    DocxCoverLetterRenderer,
    RenderDocumentService,
  ],
})
export class DocumentsModule {}
