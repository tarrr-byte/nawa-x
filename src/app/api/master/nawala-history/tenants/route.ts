
import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { isMasterAuthenticated } from "../../../../../lib/auth-server";

export async function GET(request: Request) {
  try {
    if (!(await isMasterAuthenticated())) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        {
          status: 401,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() || "";

    if (query.length < 2) {
      return NextResponse.json(
        { success: true, data: [] },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const tenants = await prisma.tenant.findMany({
      where: {
        OR: [
          {
            name: {
              contains: query,
              mode: "insensitive",
            },
          },
          {
            email: {
              contains: query,
              mode: "insensitive",
            },
          },
        ],
      },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: {
        name: "asc",
      },
      take: 10,
    });

    return NextResponse.json(
      {
        success: true,
        data: tenants,
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("[Master Tenant Search] Failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to search tenants",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
