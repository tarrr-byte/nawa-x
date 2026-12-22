/*
  Warnings:

  - A unique constraint covering the columns `[shortLinkId,domainId,destinationUrl]` on the table `short_link_domains` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "short_link_domains_shortLinkId_domainId_key";

-- CreateIndex
CREATE UNIQUE INDEX "short_link_domains_shortLinkId_domainId_destinationUrl_key" ON "short_link_domains"("shortLinkId", "domainId", "destinationUrl");
