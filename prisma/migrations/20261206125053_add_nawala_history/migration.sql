-- CreateEnum
CREATE TYPE "NawalaCheckResult" AS ENUM ('ALLOWED', 'BLOCKED', 'TIMEOUT', 'ERROR');

-- CreateEnum
CREATE TYPE "NawalaCheckSource" AS ENUM ('AUTOMATIC', 'MANUAL');

-- AlterEnum
ALTER TYPE "NawalaStatus" ADD VALUE 'UNKNOWN';

-- CreateTable
CREATE TABLE "nawala_check_history" (
    "id" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL,
    "result" "NawalaCheckResult" NOT NULL,
    "source" "NawalaCheckSource" NOT NULL DEFAULT 'AUTOMATIC',
    "responseDetail" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nawala_check_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nawala_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "intervalMinutes" INTEGER NOT NULL DEFAULT 60,
    "nextRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nawala_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "nawala_check_history_domainId_checkedAt_idx" ON "nawala_check_history"("domainId", "checkedAt");

-- CreateIndex
CREATE INDEX "nawala_check_history_result_idx" ON "nawala_check_history"("result");

-- AddForeignKey
ALTER TABLE "nawala_check_history" ADD CONSTRAINT "nawala_check_history_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE CASCADE;
