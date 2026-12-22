
import { prisma } from "./prisma";

export async function scheduleNextNawalaRun(
  tenantId: string,
  fencingToken: bigint,
  retryDelayMinutes?: number
) {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

      const rows = await tx.$queryRaw<
        Array<{
          fencingToken: bigint;
          enabled: boolean;
          intervalMinutes: number;
        }>
      >`
        SELECT
          "fencingToken",
          "enabled",
          "intervalMinutes"
        FROM "nawala_settings"
        WHERE "tenantId" = ${tenantId}
        FOR UPDATE
      `;

      if (
        rows.length === 0 ||
        rows[0].fencingToken !== fencingToken
      ) {
        throw new Error(
          "Nawala fencing token is stale; refusing to update schedule"
        );
      }

      const settings = rows[0];

      if (!settings.enabled) {
        return {
          scheduled: false,
          reason: "DISABLED" as const,
        };
      }

      const delayMinutes =
        retryDelayMinutes ?? settings.intervalMinutes;

      if (
        !Number.isInteger(delayMinutes) ||
        delayMinutes < 1
      ) {
        throw new Error("Invalid Nawala schedule delay");
      }

      const nextRunAt = new Date(
        Date.now() + delayMinutes * 60 * 1000
      );

      await tx.nawalaSettings.update({
        where: { tenantId },
        data: { nextRunAt },
      });

      return {
        scheduled: true,
        nextRunAt,
      };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}
