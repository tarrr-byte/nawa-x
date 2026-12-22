
import { prisma } from "./prisma";

export type NawalaBatchResult = {
  domain: string;
  checkedStatus: "ALLOWED" | "BLOCKED" | "UNKNOWN";
  savedStatus: "ALLOWED" | "BLOCKED" | "UNKNOWN" | "PENDING";
  attempts: number;
  deactivated?: boolean;
  failed?: boolean;
};

function getJakartaDayRange(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const getPart = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);

  const year = getPart("year");
  const month = getPart("month");
  const day = getPart("day");

  const start = new Date(
    Date.UTC(year, month - 1, day) - 7 * 60 * 60 * 1000
  );

  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  return { start, end };
}

function formatNumber(value: number) {
  return value.toLocaleString("id-ID");
}

export async function buildNawalaDailyTelegramReport(
  results: NawalaBatchResult[],
  tenantId: string
): Promise<string> {
  const now = new Date();
  const { start, end } = getJakartaDayRange(now);

  const allowed = results.filter(
    (item) => !item.failed && item.savedStatus === "ALLOWED"
  ).length;

  const blocked = results.filter(
    (item) => !item.failed && item.savedStatus === "BLOCKED"
  ).length;

  const unknown = results.filter(
    (item) => !item.failed && item.savedStatus === "UNKNOWN"
  ).length;

  const [
    totalClicks,
    activeDomains,
    blockedCount,
    rotatorClickGroups,
    destinationGroups,
    blockedHistory,
  ] = await Promise.all([
    // Total tenant clicks for the current Jakarta day.
    // Historical clicks remain counted even if their rotator is deleted later.
    prisma.clickLog.count({
      where: {
        tenantId,
        clickedAt: { gte: start, lt: end },
      },
    }),

    prisma.tenantDomain.count({
      where: {
        tenantId,
        deletedAt: null,
        isActive: true,
        status: "ACTIVE",
        domain: {
          nawalaStatus: "ALLOWED",
        },
      },
    }),

    prisma.tenantDomain.count({
      where: {
        tenantId,
        deletedAt: null,
        domain: {
          nawalaStatus: "BLOCKED",
        },
      },
    }),

    // Group clicks only for rotators that have not been soft-deleted.
    prisma.clickLog.groupBy({
      by: ["shortLinkId"],
      where: {
        tenantId,
        clickedAt: { gte: start, lt: end },
        shortLinkId: { not: null },
        shortLink: {
          is: {
            deletedAt: null,
          },
        },
      },
      _count: { id: true },
      orderBy: {
        _count: { id: "desc" },
      },
      take: 20,
    }),

    // Destination statistics exclude clicks belonging to deleted rotators.
    prisma.clickLog.groupBy({
      by: ["destinationDomain"],
      where: {
        tenantId,
        clickedAt: { gte: start, lt: end },
        destinationDomain: { not: "" },
        shortLink: {
          is: {
            deletedAt: null,
          },
        },
      },
      _count: { id: true },
      _max: { clickedAt: true },
      orderBy: {
        _count: { id: "desc" },
      },
      take: 5,
    }),

    // Show BLOCKED events from this Jakarta day only.
    // Deleted tenant-domain associations are excluded.
    prisma.nawalaCheckHistory.findMany({
      where: {
        result: "BLOCKED",
        checkedAt: { gte: start, lt: end },
        domain: {
          tenantDomains: {
            some: {
              tenantId,
              deletedAt: null,
            },
          },
        },
      },
      select: {
        domainId: true,
        domain: {
          select: {
            domain: true,
          },
        },
      },
      distinct: ["domainId"],
      orderBy: {
        domainId: "asc",
      },
    }),
  ]);

  const rotatorIds = rotatorClickGroups
    .map((item) => item.shortLinkId)
    .filter((id): id is string => id !== null);

  const existingRotators = rotatorIds.length
    ? await prisma.shortLink.findMany({
        where: {
          tenantId,
          id: { in: rotatorIds },
          deletedAt: null,
        },
        select: {
          id: true,
          code: true,
        },
      })
    : [];

  const rotatorMap = new Map(
    existingRotators.map((item) => [item.id, item.code])
  );

  const topRotatorLines = rotatorClickGroups
    .filter(
      (item) =>
        item.shortLinkId !== null &&
        rotatorMap.has(item.shortLinkId)
    )
    .slice(0, 5)
    .map((item) => {
      const code = rotatorMap.get(item.shortLinkId!)!;

      return `• \`/r/${code}\` — ${formatNumber(item._count.id)} klik`;
    });

  const topDestinationLines = destinationGroups.map((item) => {
    const lastClick = item._max.clickedAt
      ? item._max.clickedAt.toLocaleTimeString("id-ID", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
      : "-";

    return `• \`${item.destinationDomain}\` — ${formatNumber(item._count.id)} klik (last: ${lastClick})`;
  });

  const blockedDomainLines = blockedHistory.length
    ? blockedHistory.map(
        (item) => `• \`${item.domain.domain}\``
      )
    : ["• Not found"];

  const dateLabel = now.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const timeLabel = now.toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  return [
    "*✨NAWA-X DAILY REPORT*",
    "",
    `_DateTime: ${dateLabel}, ${timeLabel}_`,
    "",
    `*Total processed: ${results.length}*`,
    "",
    `✅Allowed: ${allowed}`,
    `🚫Blocked: ${blocked}`,
    `⚠️Unknown / Timeout: ${unknown}`,
    "",
    `Total Klik Today: ${formatNumber(totalClicks)}`,
    `Links Active: ${formatNumber(activeDomains)}`,
    `Links Blocked: ${formatNumber(blockedCount)}`,
    "",
    "*Top Rotators Today:*",
    ...(topRotatorLines.length ? topRotatorLines : ["• Not found"]),
    "",
    "*Top Destination Links:*",
    ...(topDestinationLines.length
      ? topDestinationLines
      : ["• Not found"]),
    "",
    "*Domain Blocked:*",
    ...blockedDomainLines,
  ].join("\n");
}
