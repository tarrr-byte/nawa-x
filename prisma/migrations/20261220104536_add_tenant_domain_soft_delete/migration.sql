-- AlterTable
ALTER TABLE "tenant_domains" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "tenant_domains_tenantId_deletedAt_idx" ON "tenant_domains"("tenantId", "deletedAt");
