-- CreateEnum
CREATE TYPE "NawalaResolutionSource" AS ENUM ('KOMDIGI', 'SNAPSHOT', 'UNRESOLVED');

-- CreateTable
CREATE TABLE "nawala_check_records" (
    "id" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,
    "status" "NawalaStatus" NOT NULL,
    "source" "NawalaCheckSource" NOT NULL,
    "resolutionSource" "NawalaResolutionSource" NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "nawala_check_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "nawala_check_records_domainId_checkedAt_idx" ON "nawala_check_records"("domainId", "checkedAt");

-- CreateIndex
CREATE INDEX "nawala_check_records_status_idx" ON "nawala_check_records"("status");

-- AddForeignKey
ALTER TABLE "nawala_check_records" ADD CONSTRAINT "nawala_check_records_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
