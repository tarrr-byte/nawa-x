
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { buildNawalaDailyTelegramReport } from "../src/lib/telegram-report";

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

async function main() {
  const tenant = await prisma.tenant.findFirst({
    where: { isActive: true },
    select: { id: true },
  });

  if (!tenant) {
    throw new Error("No active tenant found for Telegram report test");
  }

  const report = await buildNawalaDailyTelegramReport(
    mockResults,
    tenant.id
  );

  console.log("=== TELEGRAM DAILY REPORT TEST ===");
  console.log("Tenant:", tenant.id);
  console.log(report);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
