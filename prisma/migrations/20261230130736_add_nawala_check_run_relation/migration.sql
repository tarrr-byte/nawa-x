-- AlterTable
ALTER TABLE "nawala_check_history" ADD COLUMN     "checkRecordId" TEXT;

-- AlterTable
ALTER TABLE "nawala_check_records" ADD COLUMN     "snapshotVersion" TEXT;

-- CreateIndex
CREATE INDEX "nawala_check_history_checkRecordId_idx" ON "nawala_check_history"("checkRecordId");

-- AddForeignKey
ALTER TABLE "nawala_check_history" ADD CONSTRAINT "nawala_check_history_checkRecordId_fkey" FOREIGN KEY ("checkRecordId") REFERENCES "nawala_check_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;
