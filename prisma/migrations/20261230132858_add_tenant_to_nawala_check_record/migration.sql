-- AlterTable
ALTER TABLE "nawala_check_records" ADD COLUMN     "tenantId" TEXT;

-- CreateIndex
CREATE INDEX "nawala_check_records_tenantId_checkedAt_idx" ON "nawala_check_records"("tenantId", "checkedAt");

-- AddForeignKey
ALTER TABLE "nawala_check_records" ADD CONSTRAINT "nawala_check_records_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
