
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { buildNawalaDailyTelegramReport } from "../src/lib/telegram-report";
import { sendTelegramMessage } from "../src/lib/telegram-sender";

async function testTelegramDelivery() {
  const tenant = await prisma.tenant.findFirst({
    where: { isActive: true },
    select: { id: true },
  });

  if (!tenant) {
    throw new Error("No active tenant found for Telegram delivery test");
  }

  const tenantId = tenant.id;

  const mockResults = [
    {
      domain: "domain-allowed.example",
      checkedStatus: "ALLOWED" as const,
      savedStatus: "ALLOWED" as const,
      attempts: 1,
    },
    {
      domain: "domain-blocked.example",
      checkedStatus: "BLOCKED" as const,
      savedStatus: "BLOCKED" as const,
      attempts: 1,
    },
    {
      domain: "domain-unknown.example",
      checkedStatus: "UNKNOWN" as const,
      savedStatus: "UNKNOWN" as const,
      attempts: 3,
    },
  ];

  const report = await buildNawalaDailyTelegramReport(
    mockResults,
    tenantId
  );

  const result = await sendTelegramMessage(report, tenantId);

  console.log("=== TELEGRAM DELIVERY TEST ===");
  console.log("Tenant:", tenantId);
  console.log(result);
}

testTelegramDelivery()
  .catch((error) => {
    console.error("Telegram delivery test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
