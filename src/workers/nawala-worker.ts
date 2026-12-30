
import "dotenv/config";

import { prisma } from "../lib/prisma";
import { runNawalaBatchCheck } from "../lib/nawala-batch";
import { withNawalaLock } from "../lib/nawala-lock";
import { scheduleNextNawalaRun } from "../lib/nawala-schedule";
import {
  loadTrustPositifSnapshot,
  reloadTrustPositifSnapshotIfChanged,
} from "../lib/trustpositif-snapshot";
import { updateNawalaWorkerHealth } from "../lib/nawala-worker-health";

const RETRY_DELAY_MINUTES = 5;
const POLL_INTERVAL_MS = 15000;

function throwIfLockLost(signal: AbortSignal) {
  if (signal.aborted) {
    throw new Error("Nawala lock lost; worker task cancelled");
  }
}

async function processTenant(tenantId: string) {
  const lockResult = await withNawalaLock(
    tenantId,
    async (signal, fencingToken) => {
      console.log(`Nawala lock acquired for tenant ${tenantId}`);

      throwIfLockLost(signal);

      const settings = await prisma.nawalaSettings.findUnique({
        where: { tenantId },
      });

      throwIfLockLost(signal);

      if (!settings?.enabled) {
        console.log(`Automation disabled for tenant ${tenantId}`);
        return;
      }

      if (settings.nextRunAt && settings.nextRunAt > new Date()) {
        console.log(`Schedule postponed for tenant ${tenantId}`);
        return;
      }

      console.log(`Starting Nawala full scan for tenant ${tenantId}`);

      let batchFailed = false;

      try {
        const result = await runNawalaBatchCheck(
          tenantId,
          signal,
          fencingToken
        );

        throwIfLockLost(signal);

        console.log(`Nawala scan completed for tenant ${tenantId}:`, {
          checked: result.checked,
          failed: result.failed,
          success: result.success,
          message: result.message,
        });
      } catch (error) {
        if (signal.aborted) {
          throw error;
        }

        batchFailed = true;
        console.error(`Nawala scan failed for tenant ${tenantId}:`, error);
      }

      throwIfLockLost(signal);

      const scheduleResult = await scheduleNextNawalaRun(
        tenantId,
        fencingToken,
        batchFailed ? RETRY_DELAY_MINUTES : undefined
      );

      throwIfLockLost(signal);

      if (scheduleResult.scheduled) {
        console.log(
          batchFailed
            ? `Nawala retry scheduled for tenant ${tenantId}:`
            : `Next Nawala scan for tenant ${tenantId}:`,
          scheduleResult.nextRunAt
        );
      } else {
        console.log(
          `Automation stopped for tenant ${tenantId}. No next scan scheduled.`
        );
      }
    }
  );

  if (!lockResult.acquired) {
    console.log(`Tenant ${tenantId} already has a running Nawala check`);
  } else {
    console.log(`Nawala lock released for tenant ${tenantId}`);
  }
}


let shutdownRequested = false;
let shutdownSignal: NodeJS.Signals | null = null;

process.once("SIGINT", () => {
  shutdownRequested = true;
  shutdownSignal = "SIGINT";
  console.log("[Nawala Worker] Graceful shutdown requested (SIGINT)");
});

process.once("SIGTERM", () => {
  shutdownRequested = true;
  shutdownSignal = "SIGTERM";
  console.log("[Nawala Worker] Graceful shutdown requested (SIGTERM)");
});

async function runWorker() {
  console.log("Nawala multi-tenant worker started");

  const startedAt = new Date();
  let snapshotInitialized = false;
  let lastError: string | null = null;
  let lastCycleAt: Date | undefined;
  let heartbeatInProgress = false;

  const heartbeat = async () => {
    if (heartbeatInProgress) return;

    heartbeatInProgress = true;

    try {
      await updateNawalaWorkerHealth("RUNNING", {
        startedAt,
        lastCycleAt,
        lastError,
      });
    } catch (error) {
      console.error("[Nawala Worker Health] Heartbeat failed:", error);
    } finally {
      heartbeatInProgress = false;
    }
  };

  await heartbeat();

  const heartbeatTimer = setInterval(() => {
    if (!shutdownRequested) {
      void heartbeat();
    }
  }, POLL_INTERVAL_MS);

  try {
    while (!shutdownRequested) {
      try {
        if (!snapshotInitialized) {
          const result = loadTrustPositifSnapshot();
          snapshotInitialized = true;
          console.log("[TrustPositif Snapshot] Startup loaded:", result);
        } else {
          reloadTrustPositifSnapshotIfChanged();
        }
      } catch (error) {
        lastError =
          error instanceof Error ? error.message : "Snapshot load failed";

        console.error("[TrustPositif Snapshot] Load/reload failed:", error);
      }

      try {
        const now = new Date();

        const dueTenants = await prisma.nawalaSettings.findMany({
          where: {
            enabled: true,
            tenant: {
              isActive: true,
            },
            OR: [
              { nextRunAt: null },
              { nextRunAt: { lte: now } },
            ],
          },
          select: {
            tenantId: true,
          },
          orderBy: {
            nextRunAt: "asc",
          },
        });

        for (const tenant of dueTenants) {
          if (shutdownRequested) break;
          await processTenant(tenant.tenantId);
        }

        lastCycleAt = new Date();
      } catch (error) {
        lastError =
          error instanceof Error ? error.message : "Worker cycle failed";

        console.error("Nawala worker error:", error);
      }

      if (!shutdownRequested) {
        await heartbeat();

        await new Promise((resolve) =>
          setTimeout(resolve, POLL_INTERVAL_MS)
        );
      }
    }
  } finally {
    clearInterval(heartbeatTimer);

    while (heartbeatInProgress) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    if (shutdownRequested) {
      try {
        await updateNawalaWorkerHealth("STOPPED", {
          startedAt,
          lastCycleAt,
          lastError,
        });

        console.log(
          `[Nawala Worker] Stopped gracefully (${shutdownSignal ?? "unknown"})`
        );
      } catch (error) {
        console.error(
          "[Nawala Worker Health] Failed to record shutdown:",
          error
        );
      }
    }
  }
}

runWorker()
  .catch(async (error) => {
    console.error("Nawala worker stopped:", error);

    try {
      await updateNawalaWorkerHealth("ERROR", {
        lastError:
          error instanceof Error
            ? error.message
            : "Worker stopped unexpectedly",
      });
    } catch (healthError) {
      console.error(
        "[Nawala Worker Health] Failed to record fatal error:",
        healthError
      );
    }

    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });