-- CreateEnum
CREATE TYPE "NawalaWorkerStatus" AS ENUM ('RUNNING', 'STOPPED', 'ERROR');

-- CreateTable
CREATE TABLE "nawala_worker_health" (
    "id" TEXT NOT NULL DEFAULT 'nawala-worker',
    "status" "NawalaWorkerStatus" NOT NULL DEFAULT 'STOPPED',
    "startedAt" TIMESTAMP(3),
    "lastHeartbeatAt" TIMESTAMP(3),
    "lastCycleAt" TIMESTAMP(3),
    "snapshotVersion" TEXT,
    "lastError" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nawala_worker_health_pkey" PRIMARY KEY ("id")
);
