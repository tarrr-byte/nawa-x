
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
    const history = await prisma.nawalaCheckHistory.findMany({
      where: {
        domain: {
          tenantDomains: {
            some: {
              tenantId: session.tenantId,
            },
          },
        },
      },
      include: {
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

    return NextResponse.json({
      success: true,
      total: history.length,
      data: history,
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
