
import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline/promises";

async function main() {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const password = await rl.question("Masukkan password admin: ");
  rl.close();

  if (password.length < 8) {
    console.error("Password minimal 8 karakter.");
    process.exit(1);
  }

  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");

  console.log("\nSimpan baris berikut ke file .env:");
  console.log(`ADMIN_PASSWORD_HASH=scrypt:${salt}:${hash}`);
}

main().catch(console.error);
