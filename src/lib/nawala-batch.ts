
import { prisma } from "./prisma";
import { checkTrustPositif } from "./trustpositif-checker";
import { saveNawalaCheckHistory } from "./nawala-history";
import { getDomainsForAutomaticNawalaCheck } from "./nawala-scheduler";
import { sendTelegramMessage } from "./telegram-sender";
import { buildNawalaDailyTelegramReport } from "./telegram-report";
import type { NawalaBatchResult } from "./telegram-report";

const CONCURRENT_BATCH_SIZE = 5;

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new Error("Nawala lock lost; batch cancelled");
  }
}

export async function runNawalaBatchCheck(
  tenantId: string,
  signal: AbortSignal,
  fencingToken: bigint
) {
  throwIfAborted(signal);

  const settings = await prisma.nawalaSettings.findUnique({
    where: { tenantId },
  });

  throwIfAborted(signal);

  if (!settings || !settings.enabled) {
    return {
      success: false,
      message: "Automatic Nawala checking is disabled",
      checked: 0,
      failed: 0,
      results: [],
    };
  }

  const domains =
    await getDomainsForAutomaticNawalaCheck(tenantId);

  throwIfAborted(signal);

  return processNawalaBatch(
    domains,
    "AUTOMATIC",
    tenantId,
    signal,
    fencingToken
  );
}

// Manual checks include all domains associated with this tenant.
export async function runManualNawalaBatchCheck(
  tenantId: string,
  signal: AbortSignal,
  fencingToken: bigint
) {
  throwIfAborted(signal);

  const tenantDomains = await prisma.tenantDomain.findMany({
  where: {
    tenantId,
    deletedAt: null,
  },
  select: {
    domain: {
      select: {
        id: true,
        domain: true,
      },
    },
  },
  orderBy: {
    createdAt: "asc",
  },
});

  const domains = tenantDomains.map((item) => item.domain);

  throwIfAborted(signal);

  return processNawalaBatch(
    domains,
    "MANUAL",
    tenantId,
    signal,
    fencingToken
  );
}

async function processNawalaBatch(
  domains: { id: string; domain: string }[],
  source: "AUTOMATIC" | "MANUAL",
  tenantId: string,
  signal: AbortSignal,
  fencingToken: bigint
) {
  const results: NawalaBatchResult[] = [];
  let failed = 0;

  for (
    let startIndex = 0;
    startIndex < domains.length;
    startIndex += CONCURRENT_BATCH_SIZE
  ) {
    throwIfAborted(signal);

    const currentBatch = domains.slice(
      startIndex,
      startIndex + CONCURRENT_BATCH_SIZE
    );

    console.log(
      `Nawala ${source} tenant ${tenantId}: processing domains ${startIndex + 1}-${startIndex + currentBatch.length} of ${domains.length}`
    );

    const batchResults = await Promise.allSettled(
      currentBatch.map(async (item) => {
        throwIfAborted(signal);

        const checkResult = await checkTrustPositif(
          item.domain,
          fetch,
          signal
        );

        throwIfAborted(signal);

        const saved = await saveNawalaCheckHistory(
          checkResult,
          source,
          tenantId,
          fencingToken
        );

        return {
          domain: item.domain,
          checkedStatus: checkResult.status,
          savedStatus: saved.status,
          attempts: checkResult.attempts,
          deactivated: saved.deactivated,
        } satisfies NawalaBatchResult;
      })
    );

    throwIfAborted(signal);

    for (let index = 0; index < batchResults.length; index++) {
      const result = batchResults[index];

      if (result.status === "fulfilled") {
        results.push(result.value);
      } else {
        failed++;

        results.push({
          domain: currentBatch[index].domain,
          checkedStatus: "UNKNOWN",
          savedStatus: "PENDING",
          attempts: 0,
          failed: true,
        });

        console.error(
          `Nawala ${source} tenant ${tenantId} domain check failed:`,
          result.reason
        );
      }
    }
  }

  throwIfAborted(signal);

  const message = await buildNawalaDailyTelegramReport(
    results,
    tenantId
  );

  try {
    throwIfAborted(signal);

    const telegramResult = await sendTelegramMessage(
      message,
      tenantId
    );

    if (!telegramResult.success) {
      console.error(
        "Nawala Telegram notification failed:",
        telegramResult.message
      );
    }
  } catch (error) {
    if (signal.aborted) {
      throw new Error("Nawala lock lost; batch cancelled");
    }

    console.error("Nawala Telegram notification error:", error);
  }

  return {
    success: failed === 0,
    message:
      failed === 0
        ? `${source} Nawala batch completed`
        : `${source} Nawala batch completed with errors`,
    checked: results.length - failed,
    failed,
    results,
  };
}
