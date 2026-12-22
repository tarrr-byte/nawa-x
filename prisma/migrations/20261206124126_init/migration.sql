-- CreateEnum
CREATE TYPE "DomainStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "TrustStatus" AS ENUM ('ALLOWED', 'BLOCKED', 'PENDING');

-- CreateEnum
CREATE TYPE "NawalaStatus" AS ENUM ('ALLOWED', 'BLOCKED', 'PENDING');

-- CreateTable
CREATE TABLE "domains" (
    "id" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "status" "DomainStatus" NOT NULL DEFAULT 'ACTIVE',
    "trustStatus" "TrustStatus" NOT NULL DEFAULT 'PENDING',
    "nawalaStatus" "NawalaStatus" NOT NULL DEFAULT 'PENDING',
    "lastTrustCheckedAt" TIMESTAMP(3),
    "lastNawalaCheckedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "domains_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "domains_domain_key" ON "domains"("domain");

-- CreateIndex
CREATE INDEX "domains_trustStatus_idx" ON "domains"("trustStatus");

-- CreateIndex
CREATE INDEX "domains_nawalaStatus_idx" ON "domains"("nawalaStatus");
