/*
  Warnings:

  - You are about to drop the column `status` on the `domains` table. All the data in the column will be lost.
  - You are about to drop the column `domainId` on the `short_link_domains` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[tenantId]` on the table `nawala_settings` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[shortLinkId,tenantDomainId,destinationUrl]` on the table `short_link_domains` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[id,tenantId]` on the table `short_link_domains` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[id,tenantId]` on the table `short_links` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[tenantId]` on the table `telegram_settings` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `tenantId` to the `click_logs` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tenantId` to the `nawala_settings` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tenantDomainId` to the `short_link_domains` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tenantId` to the `short_link_domains` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `short_link_domains` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tenantId` to the `short_links` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tenantId` to the `telegram_settings` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "click_logs" DROP CONSTRAINT "click_logs_shortLinkDomainId_fkey";

-- DropForeignKey
ALTER TABLE "click_logs" DROP CONSTRAINT "click_logs_shortLinkId_fkey";

-- DropForeignKey
ALTER TABLE "nawala_check_history" DROP CONSTRAINT "nawala_check_history_domainId_fkey";

-- DropForeignKey
ALTER TABLE "short_link_domains" DROP CONSTRAINT "short_link_domains_domainId_fkey";

-- DropForeignKey
ALTER TABLE "short_link_domains" DROP CONSTRAINT "short_link_domains_shortLinkId_fkey";

-- DropIndex
DROP INDEX "short_link_domains_domainId_idx";

-- DropIndex
DROP INDEX "short_link_domains_shortLinkId_domainId_destinationUrl_key";

-- DropIndex
DROP INDEX "short_link_domains_shortLinkId_idx";

-- DropIndex
DROP INDEX "short_links_code_key";

-- AlterTable
ALTER TABLE "click_logs" ADD COLUMN     "entryHostname" TEXT,
ADD COLUMN     "tenantId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "domains" DROP COLUMN "status";

-- AlterTable
ALTER TABLE "nawala_settings" ADD COLUMN     "tenantId" TEXT NOT NULL,
ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "short_link_domains" DROP COLUMN "domainId",
ADD COLUMN     "tenantDomainId" TEXT NOT NULL,
ADD COLUMN     "tenantId" TEXT NOT NULL,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "short_links" ADD COLUMN     "tenantId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "telegram_settings" ADD COLUMN     "tenantId" TEXT NOT NULL,
ALTER COLUMN "id" DROP DEFAULT;

-- CreateTable
CREATE TABLE "tenants" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_domains" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "domainId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "status" "DomainStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "tenant_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shortener_domains" (
    "id" TEXT NOT NULL,
    "hostname" TEXT NOT NULL,
    "isShared" BOOLEAN NOT NULL DEFAULT false,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shortener_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_shortener_domains" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "shortenerDomainId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_shortener_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "short_link_routes" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "shortLinkId" TEXT NOT NULL,
    "shortenerDomainId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "tenantShortenerDomainId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "short_link_routes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_username_key" ON "tenants"("username");

-- CreateIndex
CREATE INDEX "tenants_isActive_idx" ON "tenants"("isActive");

-- CreateIndex
CREATE INDEX "tenant_domains_domainId_idx" ON "tenant_domains"("domainId");

-- CreateIndex
CREATE INDEX "tenant_domains_tenantId_isActive_idx" ON "tenant_domains"("tenantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_domains_tenantId_domainId_key" ON "tenant_domains"("tenantId", "domainId");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_domains_id_tenantId_key" ON "tenant_domains"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "shortener_domains_hostname_key" ON "shortener_domains"("hostname");

-- CreateIndex
CREATE INDEX "tenant_shortener_domains_shortenerDomainId_idx" ON "tenant_shortener_domains"("shortenerDomainId");

-- CreateIndex
CREATE INDEX "tenant_shortener_domains_tenantId_isActive_idx" ON "tenant_shortener_domains"("tenantId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_shortener_domains_id_tenantId_shortenerDomainId_key" ON "tenant_shortener_domains"("id", "tenantId", "shortenerDomainId");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_shortener_domains_tenantId_shortenerDomainId_key" ON "tenant_shortener_domains"("tenantId", "shortenerDomainId");

-- CreateIndex
CREATE INDEX "short_link_routes_tenantId_idx" ON "short_link_routes"("tenantId");

-- CreateIndex
CREATE INDEX "short_link_routes_shortLinkId_idx" ON "short_link_routes"("shortLinkId");

-- CreateIndex
CREATE INDEX "short_link_routes_shortenerDomainId_idx" ON "short_link_routes"("shortenerDomainId");

-- CreateIndex
CREATE UNIQUE INDEX "short_link_routes_shortenerDomainId_code_key" ON "short_link_routes"("shortenerDomainId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "nawala_settings_tenantId_key" ON "nawala_settings"("tenantId");

-- CreateIndex
CREATE INDEX "nawala_settings_enabled_nextRunAt_idx" ON "nawala_settings"("enabled", "nextRunAt");

-- CreateIndex
CREATE INDEX "short_link_domains_tenantDomainId_idx" ON "short_link_domains"("tenantDomainId");

-- CreateIndex
CREATE UNIQUE INDEX "short_link_domains_shortLinkId_tenantDomainId_destinationUr_key" ON "short_link_domains"("shortLinkId", "tenantDomainId", "destinationUrl");

-- CreateIndex
CREATE UNIQUE INDEX "short_link_domains_id_tenantId_key" ON "short_link_domains"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "short_links_id_tenantId_key" ON "short_links"("id", "tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "telegram_settings_tenantId_key" ON "telegram_settings"("tenantId");

-- AddForeignKey
ALTER TABLE "nawala_check_history" ADD CONSTRAINT "nawala_check_history_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nawala_settings" ADD CONSTRAINT "nawala_settings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "telegram_settings" ADD CONSTRAINT "telegram_settings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_links" ADD CONSTRAINT "short_links_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_link_domains" ADD CONSTRAINT "short_link_domains_shortLinkId_tenantId_fkey" FOREIGN KEY ("shortLinkId", "tenantId") REFERENCES "short_links"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_link_domains" ADD CONSTRAINT "short_link_domains_tenantDomainId_tenantId_fkey" FOREIGN KEY ("tenantDomainId", "tenantId") REFERENCES "tenant_domains"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "click_logs" ADD CONSTRAINT "click_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "click_logs" ADD CONSTRAINT "click_logs_shortLinkId_tenantId_fkey" FOREIGN KEY ("shortLinkId", "tenantId") REFERENCES "short_links"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "click_logs" ADD CONSTRAINT "click_logs_shortLinkDomainId_tenantId_fkey" FOREIGN KEY ("shortLinkDomainId", "tenantId") REFERENCES "short_link_domains"("id", "tenantId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_domains" ADD CONSTRAINT "tenant_domains_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_domains" ADD CONSTRAINT "tenant_domains_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_shortener_domains" ADD CONSTRAINT "tenant_shortener_domains_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_shortener_domains" ADD CONSTRAINT "tenant_shortener_domains_shortenerDomainId_fkey" FOREIGN KEY ("shortenerDomainId") REFERENCES "shortener_domains"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_link_routes" ADD CONSTRAINT "short_link_routes_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_link_routes" ADD CONSTRAINT "short_link_routes_shortLinkId_tenantId_fkey" FOREIGN KEY ("shortLinkId", "tenantId") REFERENCES "short_links"("id", "tenantId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_link_routes" ADD CONSTRAINT "short_link_routes_shortenerDomainId_fkey" FOREIGN KEY ("shortenerDomainId") REFERENCES "shortener_domains"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_link_routes" ADD CONSTRAINT "short_link_routes_tenantShortenerDomainId_tenantId_shorten_fkey" FOREIGN KEY ("tenantShortenerDomainId", "tenantId", "shortenerDomainId") REFERENCES "tenant_shortener_domains"("id", "tenantId", "shortenerDomainId") ON DELETE RESTRICT ON UPDATE CASCADE;
