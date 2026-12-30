-- CreateEnum
CREATE TYPE "TrustPositifUpdaterStatus" AS ENUM ('UPDATED', 'METADATA_UPDATED', 'UNCHANGED', 'FAILED');

-- CreateTable
CREATE TABLE "TrustPositifUpdaterRun" (
    "id" TEXT NOT NULL,
    "status" "TrustPositifUpdaterStatus" NOT NULL,
    "previousVersion" TEXT,
    "activeVersion" TEXT,
    "sourceOid" TEXT,
    "sourceSize" BIGINT,
    "snapshotSize" BIGINT,
    "totalLines" INTEGER,
    "indexEntries" INTEGER,
    "failureStage" TEXT,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "durationMs" INTEGER,

    CONSTRAINT "TrustPositifUpdaterRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TrustPositifUpdaterRun_startedAt_idx" ON "TrustPositifUpdaterRun"("startedAt");

-- CreateIndex
CREATE INDEX "TrustPositifUpdaterRun_status_startedAt_idx" ON "TrustPositifUpdaterRun"("status", "startedAt");
