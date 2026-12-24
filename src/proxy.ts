import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "./lib/auth";

const COOKIE_NAME = "kitakita_admin_session";

const PUBLIC_PATHS = [
  "/login",
  "/adm",
  "/api/auth/login",
  "/api/auth/master/login",
  "/api/auth/logout",
];

const MASTER_ONLY_API_PATHS = ["/api/trustpositif-config"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public authentication routes.
  if (PUBLIC_PATHS.includes(pathname)) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    const session = verifySessionToken(token);

    if (pathname === "/adm" && session) {
      return NextResponse.redirect(
        new URL(
          session.role === "MASTER" ? "/adm/dashboard" : "/",
          request.url,
        ),
      );
    }

    if (pathname === "/login" && session) {
      return NextResponse.redirect(
        new URL(
          session.role === "MASTER" ? "/adm/dashboard" : "/",
          request.url,
        ),
      );
    }

    return NextResponse.next();
  }

  // Allow public short-link redirect routes.
  if (pathname === "/r" || pathname.startsWith("/r/")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in.",
        },
        { status: 401 },
      );
    }

    const loginPath = pathname.startsWith("/adm") ? "/adm" : "/login";

    return NextResponse.redirect(new URL(loginPath, request.url));
  }

  // Enforce role-based API access.
  if (pathname.startsWith("/api/")) {
    const isMasterApi =
      pathname.startsWith("/api/master/") ||
      MASTER_ONLY_API_PATHS.includes(pathname);

    if (isMasterApi && session.role !== "MASTER") {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden. Master access required.",
        },
        { status: 403 },
      );
    }

    if (!isMasterApi && session.role !== "TENANT") {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden. Tenant access required.",
        },
        { status: 403 },
      );
    }

    return NextResponse.next();
  }

  // Restrict the Master area to Master sessions.
  if (pathname === "/adm" || pathname.startsWith("/adm/")) {
    if (session.role !== "MASTER") {
      return NextResponse.redirect(new URL("/", request.url));
    }

    return NextResponse.next();
  }

  // Keep Master sessions inside the Master area.
  if (session.role === "MASTER") {
    return NextResponse.redirect(new URL("/adm/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico)$).*)",
  ],
};
