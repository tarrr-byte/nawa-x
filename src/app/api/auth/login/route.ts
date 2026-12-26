
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import {
  createSessionToken,
  verifyPassword,
} from "../../../../lib/auth";

const COOKIE_NAME = "kitakita_admin_session";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return NextResponse.json(
        {
          success: false,
          message: "Email and password are required.",
        },
        { status: 400 }
      );
    }

    const tenant = await prisma.tenant.findUnique({
      where: { email },
      select: {
        id: true,
        passwordHash: true,
        isActive: true,
        sessionVersion: true,
      },
    });

    if (!tenant || !verifyPassword(password, tenant.passwordHash)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid email or password.",
        },
        { status: 401 }
      );
    }

    if (!tenant.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Account is inactive. Please contact support.",
        },
        { status: 403 }
      );
    }

    const token = createSessionToken(
      "TENANT",
      tenant.id,
      tenant.sessionVersion
    );

    const response = NextResponse.json({
      success: true,
      message: "Login successful.",
    });

    response.cookies.set({
      name: COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 12 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error("Tenant login failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to process login request.",
      },
      { status: 500 }
    );
  }
}
