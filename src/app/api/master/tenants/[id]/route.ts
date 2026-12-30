
import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { isMasterAuthenticated } from "../../../../../lib/auth-server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    if (!(await isMasterAuthenticated())) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Master access required.",
        },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const record = await prisma.nawalaCheckRecord.findUnique({
      where: { id },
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
        attempts: {
          select: {
            id: true,
            attempt: true,
            result: true,
            source: true,
            responseDetail: true,
            checkedAt: true,
          },
          orderBy: [
            { attempt: "asc" },
            { checkedAt: "asc" },
          ],
        },
      },
    });

    if (!record) {
      return NextResponse.json(
        {
          success: false,
          message: "Nawala check record not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: record,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("[Master Nawala History] Failed to load record:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load Nawala check details.",
      },
      { status: 500 }
    );
  }
}
