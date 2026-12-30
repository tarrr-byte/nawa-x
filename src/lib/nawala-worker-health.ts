
import { prisma } from "./prisma";
import { getTrustPositifSnapshotVersion } from "./trustpositif-snapshot";

type WorkerStatus = "RUNNING" | "STOPPED" | "ERROR";

type HeartbeatOptions = {
  lastCycleAt?: Date;
  lastError?: string | null;
  startedAt?: Date;
};

const WORKER_ID = "nawala-worker";

export async function updateNawalaWorkerHealth(
  status: WorkerStatus,
  options: HeartbeatOptions = {}
) {
  const now = new Date();

  const data = {
    status,
    lastHeartbeatAt: now,
    snapshotVersion: getTrustPositifSnapshotVersion(),
    ...(options.lastCycleAt
      ? { lastCycleAt: options.lastCycleAt }
      : {}),
    ...(options.lastError !== undefined
      ? { lastError: options.lastError?.slice(0, 4000) ?? null }
      : {}),
  };

  return prisma.nawalaWorkerHealth.upsert({
    where: { id: WORKER_ID },
    create: {
      id: WORKER_ID,
      ...data,
      startedAt: options.startedAt ?? null,
    },
    update: {
      ...data,
      ...(options.startedAt ? { startedAt: options.startedAt } : {}),
    },
  });
}
