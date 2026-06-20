-- CreateEnum
CREATE TYPE "VacancySourceType" AS ENUM ('PASTE', 'URL');

-- CreateEnum
CREATE TYPE "UserVacancyState" AS ENUM ('SAVED', 'INTERESTED', 'HIDDEN', 'ARCHIVED');

-- CreateTable
CREATE TABLE "Vacancy" (
    "id" UUID NOT NULL,
    "sourceType" "VacancySourceType" NOT NULL,
    "sourceHash" TEXT NOT NULL,
    "url" TEXT,
    "title" TEXT,
    "company" TEXT,
    "location" TEXT,
    "descriptionText" TEXT NOT NULL,
    "normalized" JSONB,
    "sourceSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vacancy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserVacancy" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "vacancyId" UUID NOT NULL,
    "state" "UserVacancyState" NOT NULL DEFAULT 'SAVED',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserVacancy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Vacancy_sourceHash_key" ON "Vacancy"("sourceHash");

-- CreateIndex
CREATE INDEX "UserVacancy_userId_idx" ON "UserVacancy"("userId");

-- CreateIndex
CREATE INDEX "UserVacancy_vacancyId_idx" ON "UserVacancy"("vacancyId");

-- CreateIndex
CREATE INDEX "UserVacancy_state_idx" ON "UserVacancy"("state");

-- CreateIndex
CREATE INDEX "UserVacancy_createdAt_idx" ON "UserVacancy"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserVacancy_userId_vacancyId_key" ON "UserVacancy"("userId", "vacancyId");

-- AddForeignKey
ALTER TABLE "UserVacancy" ADD CONSTRAINT "UserVacancy_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserVacancy" ADD CONSTRAINT "UserVacancy_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
