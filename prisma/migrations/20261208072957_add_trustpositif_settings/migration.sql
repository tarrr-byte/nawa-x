-- CreateTable
CREATE TABLE "trustpositif_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "timeoutMs" INTEGER NOT NULL DEFAULT 15000,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "batchSize" INTEGER NOT NULL DEFAULT 5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trustpositif_settings_pkey" PRIMARY KEY ("id")
);
