
import { prisma } from "./prisma";
import type { TrustPositifCheckResponse } from "./trustpositif-checker";

type CheckSource = "AUTOMATIC" | "MANUAL";
type ResolutionSource = "KOMDIGI" | "SNAPSHOT" | "UNRESOLVED";

async function validateFencingToken(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  tenantId: string,
  fencingToken?: bigint
) {
  if (fencingToken === undefined) {
    throw new Error("Nawala history requires a fencing token");
  }

  await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

  const rows = await tx.$queryRaw<
    Array<{ fencingToken: bigint }>
  >`
    SELECT "fencingToken"
    FROM "nawala_settings"
    WHERE "tenantId" = ${tenantId}
    FOR SHARE
  `;

  if (
    rows.length === 0 ||
    rows[0].fencingToken !== fencingToken
  ) {
    throw new Error(
      "Nawala fencing token is stale; refusing to save history"
    );
  }
}

async function saveBlockedStatus(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  domainId: string
) {
  await tx.tenantDomain.updateMany({
    where: { domainId },
    data: {
      isActive: false,
      status: "INACTIVE",
    },
  });

  const deactivated = await tx.shortLinkDomain.updateMany({
    where: {
      tenantDomain: { domainId },
    },
    data: {
      isActive: false,
    },
  });

  return deactivated.count;
}

export async function saveNawalaCheckHistory(
  result: TrustPositifCheckResponse,
  source: CheckSource,
  tenantId: string,
  fencingToken: bigint | undefined,
  resolutionSource: ResolutionSource,
  snapshotVersion?: string | null
) {
  return prisma.$transaction(
    async (tx) => {
      await validateFencingToken(
        tx,
        tenantId,
        fencingToken
      );

      const domain = await tx.domain.findUnique({
        where: { domain: result.domain },
      });

      if (!domain) {
        throw new Error(`Domain not found: ${result.domain}`);
      }

      const isPreviouslyBlocked =
        domain.nawalaStatus === "BLOCKED";

      const isValidResult =
        result.status === "ALLOWED" ||
        result.status === "BLOCKED";

      let newStatus = domain.nawalaStatus;

      // BLOCKED must never become ALLOWED because of a later check.
      if (!isPreviouslyBlocked && isValidResult) {
        newStatus = result.status;
      } else if (
        !isPreviouslyBlocked &&
        result.status === "UNKNOWN"
      ) {
        newStatus = "UNKNOWN";
      }

      const newTrustStatus =
        newStatus === "ALLOWED" || newStatus === "BLOCKED"
          ? newStatus
          : domain.trustStatus;

      // Create one parent record for this complete check run.
      const checkRecord = await tx.nawalaCheckRecord.create({
        data: {
          tenantId,
          domainId: domain.id,
          status: result.status,
          source,
          resolutionSource,
          snapshotVersion:
            resolutionSource === "SNAPSHOT"
              ? snapshotVersion ?? null
              : null,
        },
        select: { id: true },
      });

      // Attach all raw attempts to the same check run.
      if (result.history.length > 0) {
        await tx.nawalaCheckHistory.createMany({
          data: result.history.map((item) => ({
            domainId: domain.id,
            checkRecordId: checkRecord.id,
            attempt: item.attempt,
            result: item.result,
            source,
            responseDetail: item.detail,
          })),
        });
      }

      await tx.domain.update({
        where: { id: domain.id },
        data: {
          nawalaStatus: newStatus,
          trustStatus: newTrustStatus,
          lastNawalaCheckedAt: new Date(),
          lastTrustCheckedAt: new Date(),
        },
      });

      const removedFromRotator =
        newStatus === "BLOCKED"
          ? await saveBlockedStatus(tx, domain.id)
          : 0;

      return {
        domain: result.domain,
        previousStatus: domain.nawalaStatus,
        status: newStatus,
        attemptsSaved: result.history.length,
        source,
        deactivated:
          newStatus === "BLOCKED" &&
          domain.nawalaStatus !== "BLOCKED",
        removedFromRotator,
      };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}

export async function saveNawalaCheckError(
  domainName: string,
  source: CheckSource,
  tenantId: string,
  fencingToken?: bigint
) {
  return prisma.$transaction(
    async (tx) => {
      await validateFencingToken(
        tx,
        tenantId,
        fencingToken
      );

      const domain = await tx.domain.findUnique({
        where: { domain: domainName },
      });

      if (!domain) {
        throw new Error(`Domain not found: ${domainName}`);
      }

      const newStatus =
        domain.nawalaStatus === "BLOCKED"
          ? "BLOCKED"
          : "UNKNOWN";

      const newTrustStatus =
        newStatus === "BLOCKED"
          ? "BLOCKED"
          : domain.trustStatus;

      const checkRecord = await tx.nawalaCheckRecord.create({
        data: {
          tenantId,
          domainId: domain.id,
          status: newStatus,
          source,
          resolutionSource: "UNRESOLVED",
        },
        select: { id: true },
      });

      await tx.nawalaCheckHistory.create({
        data: {
          domainId: domain.id,
          checkRecordId: checkRecord.id,
          attempt: 1,
          result: "ERROR",
          source,
          responseDetail: "Unexpected error during Nawala check",
        },
      });

      await tx.domain.update({
        where: { id: domain.id },
        data: {
          nawalaStatus: newStatus,
          trustStatus: newTrustStatus,
          lastNawalaCheckedAt: new Date(),
          lastTrustCheckedAt: new Date(),
        },
      });

      const removedFromRotator =
        newStatus === "BLOCKED"
          ? await saveBlockedStatus(tx, domain.id)
          : 0;

      return {
        domain: domainName,
        previousStatus: domain.nawalaStatus,
        status: newStatus,
        source,
        deactivated:
          newStatus === "BLOCKED" &&
          domain.nawalaStatus !== "BLOCKED",
        removedFromRotator,
      };
    },
    {
      maxWait: 10000,
      timeout: 15000,
    }
  );
}
