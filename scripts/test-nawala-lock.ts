
import "dotenv/config";
import { Client } from "pg";

const LOCK_ID = 2026120601;

async function testLock() {
  const clientA = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  const clientB = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  await clientA.connect();
  await clientB.connect();

  try {
    const first = await clientA.query(
      "SELECT pg_try_advisory_lock($1) AS locked",
      [LOCK_ID]
    );

    const second = await clientB.query(
      "SELECT pg_try_advisory_lock($1) AS locked",
      [LOCK_ID]
    );

    console.log("Client A acquired:", first.rows[0].locked);
    console.log("Client B acquired while A holds lock:", second.rows[0].locked);

    await clientA.query(
      "SELECT pg_advisory_unlock($1)",
      [LOCK_ID]
    );

    const third = await clientB.query(
      "SELECT pg_try_advisory_lock($1) AS locked",
      [LOCK_ID]
    );

    console.log("Client B acquired after A releases:", third.rows[0].locked);

    await clientB.query(
      "SELECT pg_advisory_unlock($1)",
      [LOCK_ID]
    );
  } finally {
    await clientA.end();
    await clientB.end();
  }
}

testLock().catch((error) => {
  console.error("Lock test failed:", error);
  process.exit(1);
});
