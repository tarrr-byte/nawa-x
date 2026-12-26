
import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { hashPassword } from "../../../../../lib/auth";
import { isMasterAuthenticated } from "../../../../../lib/auth-server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    if (!(await isMasterAuthenticated())) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Master access required.",
        },
        { status: 401 },
      );
    }

    const { id } = await context.params;
    const body = await request.json();

    const existingTenant = await prisma.tenant.findUnique({
      where: { id },
      select: {
        id: true,
        isActive: true,
      },
    });

    if (!existingTenant) {
      return NextResponse.json(
        {
          success: false,
          message: "User account not found.",
        },
        { status: 404 },
      );
    }

    const data: {
      name?: string;
      email?: string;
      isActive?: boolean;
      passwordHash?: string;
      sessionVersion?: { increment: number };
    } = {};

    if (body.name !== undefined) {
      const name = String(body.name).trim();

      if (!name || name.length > 100) {
        return NextResponse.json(
          {
            success: false,
            message: "Name must be between 1 and 100 characters.",
          },
          { status: 400 },
        );
      }

      data.name = name;
    }

    if (body.email !== undefined) {
      const email = String(body.email).trim().toLowerCase();

      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid email address.",
          },
          { status: 400 },
        );
      }

      data.email = email;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return NextResponse.json(
          {
            success: false,
            message: "isActive must be a boolean.",
          },
          { status: 400 },
        );
      }

      data.isActive = body.isActive;
    }

    if (body.password !== undefined) {
      if (typeof body.password !== "string" || body.password.length < 8) {
        return NextResponse.json(
          {
            success: false,
            message: "Password must be at least 8 characters.",
          },
          { status: 400 },
        );
      }

      data.passwordHash = hashPassword(body.password);
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid fields provided for update.",
        },
        { status: 400 },
      );
    }

    const passwordChanged = data.passwordHash !== undefined;
    const tenantDeactivated =
      existingTenant.isActive && data.isActive === false;

    if (passwordChanged || tenantDeactivated) {
      data.sessionVersion = { increment: 1 };
    }

    const tenant = await prisma.tenant.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "User account updated successfully.",
      data: tenant,
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Email is already in use.",
        },
        { status: 409 },
      );
    }

    console.error("Failed to update user:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update user account.",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    if (!(await isMasterAuthenticated())) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Master access required.",
        },
        { status: 401 },
      );
    }

    const { id } = await context.params;

    const tenant = await prisma.tenant.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!tenant) {
      return NextResponse.json(
        {
          success: false,
          message: "User account not found.",
        },
        { status: 404 },
      );
    }

    await prisma.tenant.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "User account deleted successfully.",
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error.code === "P2003" || error.code === "P2014")
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User cannot be deleted because related records still exist. Deactivate the account instead.",
        },
        { status: 409 },
      );
    }

    console.error("Failed to delete user:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to delete user account.",
      },
      { status: 500 },
    );
  }
}
