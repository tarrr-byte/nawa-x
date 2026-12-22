-- AlterTable
ALTER TABLE "short_links" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "short_links_tenantId_deletedAt_idx" ON "short_links"("tenantId", "deletedAt");
