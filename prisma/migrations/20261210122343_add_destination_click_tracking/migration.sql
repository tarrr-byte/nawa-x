-- AlterTable
ALTER TABLE "click_logs" ADD COLUMN     "shortLinkDomainId" TEXT;

-- CreateIndex
CREATE INDEX "click_logs_shortLinkDomainId_clickedAt_idx" ON "click_logs"("shortLinkDomainId", "clickedAt");

-- AddForeignKey
ALTER TABLE "click_logs" ADD CONSTRAINT "click_logs_shortLinkDomainId_fkey" FOREIGN KEY ("shortLinkDomainId") REFERENCES "short_link_domains"("id") ON DELETE SET NULL ON UPDATE CASCADE;
