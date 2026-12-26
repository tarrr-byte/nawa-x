
import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function main() {
  const username = process.env.ADMIN_USERNAME?.trim();
  const passwordHash = process.env.ADMIN_PASSWORD_HASH;

  if (!username || !passwordHash) {
    throw new Error("Master bootstrap credentials are not configured.");
  }

  const existingAccount = await prisma.masterAccount.findFirst({
    select: { id: true },
  });

  if (existingAccount) {
    console.log("Master account already exists. No changes made.");
    return;
  }

  await prisma.masterAccount.create({
    data: {
      username,
      passwordHash,
    },
  });

  console.log("Initial Master account created successfully.");
}

main()
  .catch((error) => {
    console.error("Master bootstrap failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
