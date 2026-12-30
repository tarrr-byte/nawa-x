
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { getTenantSession } from "../../../lib/auth-server";

export async function GET() {
  const session = await getTenantSession();

  if (!session) {
    return NextResponse.json(
      {
        success: false,
        message: "Unauthorized. Please log in.",
      },
      { status: 401 }
    );
  }

  try {
    const records = await prisma.nawalaCheckRecord.findMany({
      where: {
        domain: {
          tenantDomains: {
            some: {
              tenantId: session.tenantId,
              deletedAt: null,
            },
          },
        },
      },
      select: {
        id: true,
        status: true,
        source: true,
        checkedAt: true,
        domain: {
          select: {
            domain: true,
            nawalaStatus: true,
          },
        },
      },
      orderBy: {
        checkedAt: "desc",
      },
      take: 30,
    });

    const data = records.map((record) => ({
      id: record.id,
      result: record.status,
      source: record.source,
      checkedAt: record.checkedAt,
      domain: record.domain,
    }));

    return NextResponse.json({
      success: true,
      total: data.length,
      data,
    });
  } catch (error) {
    console.error("Failed to retrieve Nawala history:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve Nawala history",
      },
      { status: 500 }
    );
  }
}
