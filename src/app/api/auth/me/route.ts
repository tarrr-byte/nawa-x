
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getTenantSession } from "../../../../lib/auth-server";

export async function GET() {
  try {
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

    const tenant = await prisma.tenant.findUnique({
      where: {
        id: session.tenantId,
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    if (!tenant) {
      return NextResponse.json(
        {
          success: false,
          message: "Tenant account not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: tenant,
    });
  } catch (error) {
    console.error("Failed to load tenant profile:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load tenant profile.",
      },
      { status: 500 }
    );
  }
}
