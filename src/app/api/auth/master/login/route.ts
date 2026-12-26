
import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import {
  createSessionToken,
  verifyPassword,
} from "../../../../../lib/auth";

const COOKIE_NAME = "kitakita_admin_session";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json(
        {
          success: false,
          message: "Username and password are required.",
        },
        { status: 400 }
      );
    }

    const master = await prisma.masterAccount.findUnique({
      where: { username },
      select: {
        id: true,
        passwordHash: true,
      },
    });

    if (!master || !verifyPassword(password, master.passwordHash)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid username or password.",
        },
        { status: 401 }
      );
    }

    const token = createSessionToken("MASTER");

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
    console.error("Master login failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to process login request.",
      },
      { status: 500 }
    );
  }
}
