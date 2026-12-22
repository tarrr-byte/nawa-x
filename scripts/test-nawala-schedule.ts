
import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function main() {
  const tenant = await prisma.tenant.findFirst({
    where: { isActive: true },
    select: { id: true },
  });

  if (!tenant) {
    throw new Error("No active tenant found for schedule test");
  }

  const tenantId = tenant.id;
  const futureRunAt = new Date(Date.now() + 60 * 60 * 1000);

  const original = await prisma.nawalaSettings.findUnique({
    where: { tenantId },
  });

  try {
    await prisma.nawalaSettings.upsert({
      where: { tenantId },
      update: {
        enabled: true,
        nextRunAt: futureRunAt,
      },
      create: {
        tenantId,
        enabled: true,
        intervalMinutes: 60,
        nextRunAt: futureRunAt,
      },
    });

    const settings = await prisma.nawalaSettings.findUnique({
      where: { tenantId },
    });

    const shouldRun =
      settings?.enabled === true &&
      (!settings.nextRunAt ||
        settings.nextRunAt <= new Date());

    console.log("Tenant:", tenantId);
    console.log("Scheduler enabled:", settings?.enabled);
    console.log("Next run:", settings?.nextRunAt);
    console.log("Should run batch:", shouldRun);

    if (shouldRun) {
      throw new Error("Schedule test failed: batch should not run");
    }

    console.log("SCHEDULE TEST PASSED");
  } finally {
    if (original) {
      await prisma.nawalaSettings.update({
        where: { tenantId },
        data: {
          enabled: original.enabled,
          intervalMinutes: original.intervalMinutes,
          nextRunAt: original.nextRunAt,
        },
      });
    } else {
      await prisma.nawalaSettings.deleteMany({
        where: { tenantId },
      });
    }

    console.log("Original Nawala settings restored");
  }
}

main()
  .catch((error) => {
    console.error("Schedule test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
