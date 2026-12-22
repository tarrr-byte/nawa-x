
import { prisma } from "./prisma";

export async function getDomainsForAutomaticNawalaCheck(
  tenantId: string
) {
  const tenantDomains = await prisma.tenantDomain.findMany({
    where: {
      tenantId,
      deletedAt: null,
      isActive: true,
      status: "ACTIVE",
      domain: {
        nawalaStatus: {
          not: "BLOCKED",
        },
      },
    },
    select: {
      domain: {
        select: {
          id: true,
          domain: true,
          nawalaStatus: true,
          lastNawalaCheckedAt: true,
          createdAt: true,
        },
      },
    },
    orderBy: [
      {
        domain: {
          lastNawalaCheckedAt: {
            sort: "asc",
            nulls: "first",
          },
        },
      },
      {
        domain: {
          createdAt: "asc",
        },
      },
    ],
  });

  return tenantDomains.map((item) => item.domain);
}
