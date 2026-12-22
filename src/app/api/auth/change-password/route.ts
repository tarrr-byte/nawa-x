
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getTenantSession } from "../../../../lib/auth-server";
import {
  hashPassword,
  verifyPassword,
} from "../../../../lib/auth";

export async function POST(request: Request) {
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

    const body = await request.json();

    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        {
          success: false,
          message: "Current password and new password are required.",
        },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        {
          success: false,
          message: "New password must be at least 8 characters.",
        },
        { status: 400 }
      );
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        {
          success: false,
          message: "New password must be different from current password.",
        },
        { status: 400 }
      );
    }

    const tenant = await prisma.tenant.findUnique({
      where: {
        id: session.tenantId,
      },
      select: {
        id: true,
        passwordHash: true,
        isActive: true,
      },
    });

    if (!tenant || !tenant.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Tenant account not found or inactive.",
        },
        { status: 404 }
      );
    }

    if (!verifyPassword(currentPassword, tenant.passwordHash)) {
      return NextResponse.json(
        {
          success: false,
          message: "Current password is incorrect.",
        },
        { status: 400 }
      );
    }

    await prisma.tenant.update({
      where: {
        id: session.tenantId,
      },
      data: {
        passwordHash: hashPassword(newPassword),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Password changed successfully.",
    });
  } catch (error) {
    console.error("Change tenant password failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to change password.",
      },
      { status: 500 }
    );
  }
}
