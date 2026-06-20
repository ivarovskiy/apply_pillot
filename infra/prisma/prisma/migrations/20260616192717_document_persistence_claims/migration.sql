-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('RESUME', 'COVER_LETTER');

-- CreateEnum
CREATE TYPE "DocumentVersionStatus" AS ENUM ('GENERATED', 'VERIFYING', 'DRAFT', 'APPROVED', 'NEEDS_REVIEW');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'FAILED');

-- CreateEnum
CREATE TYPE "ClaimProvenance" AS ENUM ('VERIFIED', 'USER_PROVIDED', 'USER_PROVIDED_UNVERIFIED', 'INFERRED_FROM_VERIFIED', 'LEARNING_TARGET', 'PORTFOLIO_SUGGESTION', 'ASPIRATIONAL_ONLY');

-- CreateEnum
CREATE TYPE "ClaimSource" AS ENUM ('RESUME_EXTRACTION', 'PROFILE', 'USER_INPUT', 'GENERATOR');

-- CreateEnum
CREATE TYPE "DocumentGenerationMode" AS ENUM ('STRICT_VERIFIED', 'AGGRESSIVE_GROUNDED', 'USER_CONTROLLED_UNVERIFIED', 'ASPIRATIONAL_DRAFT');

-- CreateTable
CREATE TABLE "GeneratedDocument" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "DocumentType" NOT NULL,
    "vacancyId" UUID,
    "matchResultId" UUID,
    "generationMode" "DocumentGenerationMode" NOT NULL,
    "currentVersionId" UUID,
    "approvedVersionId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "GeneratedDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentVersion" (
    "id" UUID NOT NULL,
    "seriesId" UUID NOT NULL,
    "type" "DocumentType" NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "DocumentVersionStatus" NOT NULL,
    "verificationStatus" "VerificationStatus" NOT NULL,
    "content" JSONB NOT NULL,
    "contentHash" TEXT NOT NULL,
    "sourceSnapshot" JSONB NOT NULL,
    "snapshotHash" TEXT NOT NULL,
    "unverifiedClaimCount" INTEGER NOT NULL DEFAULT 0,
    "unverifiedClaims" JSONB,
    "templateKey" TEXT NOT NULL,
    "templateVersion" TEXT NOT NULL,
    "renderParams" JSONB,
    "fileKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserClaim" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "provenance" "ClaimProvenance" NOT NULL,
    "source" "ClaimSource" NOT NULL,
    "evidenceFactIds" TEXT[],
    "requirementId" TEXT,
    "vacancyId" UUID,
    "matchResultId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "UserClaim_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GeneratedDocument_userId_idx" ON "GeneratedDocument"("userId");

-- CreateIndex
CREATE INDEX "GeneratedDocument_vacancyId_idx" ON "GeneratedDocument"("vacancyId");

-- CreateIndex
CREATE INDEX "GeneratedDocument_matchResultId_idx" ON "GeneratedDocument"("matchResultId");

-- CreateIndex
CREATE INDEX "GeneratedDocument_currentVersionId_idx" ON "GeneratedDocument"("currentVersionId");

-- CreateIndex
CREATE INDEX "GeneratedDocument_approvedVersionId_idx" ON "GeneratedDocument"("approvedVersionId");

-- CreateIndex
CREATE INDEX "GeneratedDocument_userId_createdAt_idx" ON "GeneratedDocument"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "DocumentVersion_seriesId_idx" ON "DocumentVersion"("seriesId");

-- CreateIndex
CREATE INDEX "DocumentVersion_status_idx" ON "DocumentVersion"("status");

-- CreateIndex
CREATE INDEX "DocumentVersion_verificationStatus_idx" ON "DocumentVersion"("verificationStatus");

-- CreateIndex
CREATE INDEX "DocumentVersion_contentHash_idx" ON "DocumentVersion"("contentHash");

-- CreateIndex
CREATE INDEX "DocumentVersion_snapshotHash_idx" ON "DocumentVersion"("snapshotHash");

-- CreateIndex
CREATE INDEX "DocumentVersion_createdAt_idx" ON "DocumentVersion"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentVersion_seriesId_version_key" ON "DocumentVersion"("seriesId", "version");

-- CreateIndex
CREATE INDEX "UserClaim_userId_idx" ON "UserClaim"("userId");

-- CreateIndex
CREATE INDEX "UserClaim_vacancyId_idx" ON "UserClaim"("vacancyId");

-- CreateIndex
CREATE INDEX "UserClaim_matchResultId_idx" ON "UserClaim"("matchResultId");

-- CreateIndex
CREATE INDEX "UserClaim_provenance_idx" ON "UserClaim"("provenance");

-- CreateIndex
CREATE INDEX "UserClaim_source_idx" ON "UserClaim"("source");

-- CreateIndex
CREATE INDEX "UserClaim_userId_createdAt_idx" ON "UserClaim"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "GeneratedDocument" ADD CONSTRAINT "GeneratedDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeneratedDocument" ADD CONSTRAINT "GeneratedDocument_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeneratedDocument" ADD CONSTRAINT "GeneratedDocument_matchResultId_fkey" FOREIGN KEY ("matchResultId") REFERENCES "MatchResult"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "GeneratedDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserClaim" ADD CONSTRAINT "UserClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserClaim" ADD CONSTRAINT "UserClaim_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserClaim" ADD CONSTRAINT "UserClaim_matchResultId_fkey" FOREIGN KEY ("matchResultId") REFERENCES "MatchResult"("id") ON DELETE SET NULL ON UPDATE CASCADE;
