-- CreateTable
CREATE TABLE "MatchResult" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "vacancyId" UUID NOT NULL,
    "resumeId" UUID,
    "score" INTEGER NOT NULL,
    "scoringVersion" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "analysis" JSONB NOT NULL,
    "isDegraded" BOOLEAN NOT NULL DEFAULT false,
    "degradedReason" TEXT,
    "embeddingModel" TEXT NOT NULL DEFAULT 'none',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MatchResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MatchResult_inputHash_key" ON "MatchResult"("inputHash");

-- CreateIndex
CREATE INDEX "MatchResult_userId_idx" ON "MatchResult"("userId");

-- CreateIndex
CREATE INDEX "MatchResult_vacancyId_idx" ON "MatchResult"("vacancyId");

-- CreateIndex
CREATE INDEX "MatchResult_resumeId_idx" ON "MatchResult"("resumeId");

-- CreateIndex
CREATE INDEX "MatchResult_score_idx" ON "MatchResult"("score");

-- CreateIndex
CREATE INDEX "MatchResult_createdAt_idx" ON "MatchResult"("createdAt");

-- CreateIndex
CREATE INDEX "MatchResult_userId_createdAt_idx" ON "MatchResult"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "MatchResult_userId_scoringVersion_createdAt_idx" ON "MatchResult"("userId", "scoringVersion", "createdAt");

-- CreateIndex
CREATE INDEX "MatchResult_isDegraded_idx" ON "MatchResult"("isDegraded");

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE SET NULL ON UPDATE CASCADE;
