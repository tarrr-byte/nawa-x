
import "dotenv/config";

import { prisma } from "../lib/prisma";
import { runNawalaBatchCheck } from "../lib/nawala-batch";
import { withNawalaLock } from "../lib/nawala-lock";
import { scheduleNextNawalaRun } from "../lib/nawala-schedule";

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

      if (
        settings.nextRunAt &&
        settings.nextRunAt > new Date()
      ) {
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

async function runWorker() {
  console.log("Nawala multi-tenant worker started");

  while (true) {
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
        await processTenant(tenant.tenantId);
      }
    } catch (error) {
      console.error("Nawala worker error:", error);
    }

    await new Promise((resolve) =>
      setTimeout(resolve, POLL_INTERVAL_MS)
    );
  }
}

runWorker().catch(async (error) => {
  console.error("Nawala worker stopped:", error);
  await prisma.$disconnect();
  process.exit(1);
});
