-- CreateTable
CREATE TABLE "short_links" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "short_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "short_link_domains" (
    "id" TEXT NOT NULL,
    "shortLinkId" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "short_link_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "click_logs" (
    "id" TEXT NOT NULL,
    "shortLinkId" TEXT,
    "domainId" TEXT,
    "shortCode" TEXT NOT NULL,
    "destinationDomain" TEXT NOT NULL,
    "httpStatus" INTEGER NOT NULL DEFAULT 302,
    "referrer" TEXT,
    "userAgent" TEXT,
    "clickedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "click_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "short_links_code_key" ON "short_links"("code");

-- CreateIndex
CREATE INDEX "short_links_isActive_idx" ON "short_links"("isActive");

-- CreateIndex
CREATE INDEX "short_link_domains_shortLinkId_idx" ON "short_link_domains"("shortLinkId");

-- CreateIndex
CREATE INDEX "short_link_domains_domainId_idx" ON "short_link_domains"("domainId");

-- CreateIndex
CREATE UNIQUE INDEX "short_link_domains_shortLinkId_domainId_key" ON "short_link_domains"("shortLinkId", "domainId");

-- CreateIndex
CREATE INDEX "click_logs_shortLinkId_clickedAt_idx" ON "click_logs"("shortLinkId", "clickedAt");

-- CreateIndex
CREATE INDEX "click_logs_domainId_clickedAt_idx" ON "click_logs"("domainId", "clickedAt");

-- CreateIndex
CREATE INDEX "click_logs_shortCode_idx" ON "click_logs"("shortCode");

-- AddForeignKey
ALTER TABLE "short_link_domains" ADD CONSTRAINT "short_link_domains_shortLinkId_fkey" FOREIGN KEY ("shortLinkId") REFERENCES "short_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_link_domains" ADD CONSTRAINT "short_link_domains_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "click_logs" ADD CONSTRAINT "click_logs_shortLinkId_fkey" FOREIGN KEY ("shortLinkId") REFERENCES "short_links"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "click_logs" ADD CONSTRAINT "click_logs_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE SET NULL ON UPDATE CASCADE;
