
import { Client } from "pg";

const HEARTBEAT_INTERVAL_MS = 10000;
const HEARTBEAT_TIMEOUT_MS = 5000;

export async function withNawalaLock<T>(
  tenantId: string,
  task: (
    signal: AbortSignal,
    fencingToken: bigint
  ) => Promise<T>
): Promise<
  | { acquired: true; result: T }
  | { acquired: false }
> {
  if (!tenantId.trim()) {
    throw new Error("Tenant ID is required for Nawala lock");
  }

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });

  const controller = new AbortController();

  let connected = false;
  let lockAcquired = false;
  let heartbeatRunning = false;
  let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
  let lockKey: string | undefined;

  const abortTask = (reason: string) => {
    if (!controller.signal.aborted) {
      console.error(reason);
      controller.abort();
    }
  };

  const handleClientError = (error: Error) => {
    abortTask(`Nawala lock connection error: ${error.message}`);
  };

  try {
    await client.connect();
    connected = true;

    client.on("error", handleClientError);

    await client.query("SET lock_timeout = '10s'");
    await client.query("SET statement_timeout = '15s'");

    // Generate a stable advisory lock key from the tenant ID.
    const keyResult = await client.query(
      "SELECT hashtextextended($1, 0)::text AS key",
      [tenantId]
    );

    lockKey = keyResult.rows[0]?.key;

    if (!lockKey) {
      throw new Error("Failed to generate Nawala lock key");
    }

    const lockResult = await client.query(
      "SELECT pg_try_advisory_lock($1::bigint) AS locked",
      [lockKey]
    );

    lockAcquired = lockResult.rows[0]?.locked === true;

    if (!lockAcquired) {
      return { acquired: false };
    }

    // Ensure this tenant has its own settings row.
    await client.query(
      `
        INSERT INTO "nawala_settings" (
          "id",
          "tenantId",
          "enabled",
          "intervalMinutes",
          "nextRunAt",
          "fencingToken",
          "createdAt",
          "updatedAt"
        )
        VALUES (
          gen_random_uuid()::text,
          $1,
          FALSE,
          60,
          NULL,
          0,
          NOW(),
          NOW()
        )
        ON CONFLICT ("tenantId") DO NOTHING
      `,
      [tenantId]
    );

    // Issue a new fencing token for this tenant.
    const tokenResult = await client.query(
      `
        UPDATE "nawala_settings"
        SET
          "fencingToken" = "fencingToken" + 1,
          "updatedAt" = NOW()
        WHERE "tenantId" = $1
        RETURNING "fencingToken"::text AS "fencingToken"
      `,
      [tenantId]
    );

    const tokenValue = tokenResult.rows[0]?.fencingToken;

    if (tokenValue === undefined || tokenValue === null) {
      throw new Error("Failed to issue Nawala fencing token");
    }

    const fencingToken = BigInt(tokenValue);

    console.log(
      `Nawala lock acquired for tenant ${tenantId} with token ${fencingToken}`
    );

    const heartbeat = async () => {
      if (heartbeatRunning || controller.signal.aborted) {
        return;
      }

      heartbeatRunning = true;

      let timeout: ReturnType<typeof setTimeout> | undefined;

      try {
        await Promise.race([
          client.query("SELECT 1"),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => {
              reject(
                new Error(
                  `Heartbeat timed out after ${HEARTBEAT_TIMEOUT_MS}ms`
                )
              );
            }, HEARTBEAT_TIMEOUT_MS);
          }),
        ]);
      } catch (error) {
        const heartbeatError =
          error instanceof Error
            ? error
            : new Error("Unknown heartbeat error");

        abortTask(
          `Nawala lock heartbeat failed: ${heartbeatError.message}`
        );

        client.connection.stream.destroy(heartbeatError);
      } finally {
        if (timeout) {
          clearTimeout(timeout);
        }

        heartbeatRunning = false;
      }
    };

    heartbeatTimer = setInterval(() => {
      void heartbeat();
    }, HEARTBEAT_INTERVAL_MS);

    const result = await task(
      controller.signal,
      fencingToken
    );

    if (controller.signal.aborted) {
      throw new Error("Nawala lock lost; task cancelled");
    }

    return {
      acquired: true,
      result,
    };
  } finally {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
    }

    if (connected) {
      try {
        if (
          lockAcquired &&
          !controller.signal.aborted &&
          lockKey
        ) {
          await client.query(
            "SELECT pg_advisory_unlock($1::bigint)",
            [lockKey]
          );
        }
      } catch (error) {
        console.error("Failed to release Nawala lock:", error);
      } finally {
        await client.end().catch((error) => {
          console.error("Failed to close Nawala lock connection:", error);
        });

        client.removeListener("error", handleClientError);
      }
    } else {
      client.removeListener("error", handleClientError);
    }
  }
}
