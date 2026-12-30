
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { isMasterAuthenticated } from "../../../../lib/auth-server";

export async function GET(request: Request) {
  try {
    const authenticated = await isMasterAuthenticated();

    if (!authenticated) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, Number(searchParams.get("pageSize")) || 30)
    );

    const tenantId = searchParams.get("tenantId")?.trim();

    if (!tenantId) {
      return NextResponse.json(
        {
          success: false,
          message: "Tenant ID is required",
        },
        { status: 400 }
      );
    }

    const domainQuery = searchParams.get("domain")?.trim();
    const status = searchParams.get("status");
    const source = searchParams.get("source");
    const resolutionSource = searchParams.get("resolutionSource");

    const where = {
      tenantId,

      ...(domainQuery
        ? {
            domain: {
              domain: {
                contains: domainQuery,
                mode: "insensitive" as const,
              },
            },
          }
        : {}),

      ...(status &&
      ["ALLOWED", "BLOCKED", "PENDING", "UNKNOWN"].includes(status)
        ? {
            status: status as
              | "ALLOWED"
              | "BLOCKED"
              | "PENDING"
              | "UNKNOWN",
          }
        : {}),

      ...(source && ["MANUAL", "AUTOMATIC"].includes(source)
        ? {
            source: source as "MANUAL" | "AUTOMATIC",
          }
        : {}),

      ...(resolutionSource &&
      ["KOMDIGI", "SNAPSHOT", "UNRESOLVED"].includes(resolutionSource)
        ? {
            resolutionSource: resolutionSource as
              | "KOMDIGI"
              | "SNAPSHOT"
              | "UNRESOLVED",
          }
        : {}),
    };

    const [records, total] = await prisma.$transaction([
      prisma.nawalaCheckRecord.findMany({
        where,
        select: {
          id: true,
          tenantId: true,
          status: true,
          source: true,
          resolutionSource: true,
          snapshotVersion: true,
          checkedAt: true,

          tenant: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },

          domain: {
            select: {
              id: true,
              domain: true,
              nawalaStatus: true,
            },
          },

          _count: {
            select: {
              attempts: true,
            },
          },
        },
        orderBy: {
          checkedAt: "desc",
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),

      prisma.nawalaCheckRecord.count({
        where,
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: records,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "[Master Nawala History] Failed to load records:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load Nawala history",
      },
      { status: 500 }
    );
  }
}
