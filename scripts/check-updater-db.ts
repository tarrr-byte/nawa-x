import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function main() {
  const count = await prisma.trustPositifUpdaterRun.count();

  const latest = await prisma.trustPositifUpdaterRun.findFirst({
    orderBy: { startedAt: "desc" },
    select: {
      status: true,
      startedAt: true,
      activeVersion: true,
    },
  });

  console.log({ count, latest });
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
