
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { saveNawalaCheckError } from "../src/lib/nawala-history";

async function main() {
  const allowedDomain = "history-test.example";
  const blockedDomain = "queue-blocked.example";

  const tenant = await prisma.tenant.findFirst({
    where: { isActive: true },
    select: { id: true },
  });

  if (!tenant) {
    throw new Error("No active tenant found for Nawala error test");
  }

  // Test 1: ALLOWED -> UNKNOWN
  await prisma.domain.update({
    where: { domain: allowedDomain },
    data: { nawalaStatus: "ALLOWED" },
  });

  const allowedResult = await saveNawalaCheckError(
    allowedDomain,
    "AUTOMATIC",
    tenant.id
  );

  console.log("TEST 1 - ALLOWED ERROR:", allowedResult);

  // Test 2: BLOCKED must remain BLOCKED
  const blockedResult = await saveNawalaCheckError(
    blockedDomain,
    "AUTOMATIC",
    tenant.id
  );

  console.log("TEST 2 - BLOCKED ERROR:", blockedResult);

  // Verify database history
  const histories = await prisma.nawalaCheckHistory.findMany({
    where: {
      domain: {
        domain: {
          in: [allowedDomain, blockedDomain],
        },
      },
      result: "ERROR",
    },
    include: {
      domain: {
        select: {
          domain: true,
          nawalaStatus: true,
        },
      },
    },
    orderBy: {
      checkedAt: "desc",
    },
    take: 2,
  });

  console.log("SAVED ERROR HISTORY:", histories);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
