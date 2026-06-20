-- Soft-delete support for match results (cleanup controls). Existing rows stay active (NULL).
ALTER TABLE "MatchResult" ADD COLUMN "deletedAt" TIMESTAMP(3);

-- Index used by active-list / selector queries that filter on deletedAt IS NULL.
CREATE INDEX "MatchResult_deletedAt_idx" ON "MatchResult"("deletedAt");
