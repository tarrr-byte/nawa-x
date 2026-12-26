
import { cookies } from "next/headers";
import {
  verifySessionToken,
  type SessionPayload,
} from "./auth";
import { prisma } from "./prisma";

const COOKIE_NAME = "kitakita_admin_session";

export type TenantSession = SessionPayload & {
  role: "TENANT";
  tenantId: string;
  sessionVersion: number;
};

export async function getSession(): Promise<SessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;

    return verifySessionToken(token);
  } catch {
    return null;
  }
}

export async function isMasterAuthenticated(): Promise<boolean> {
  const session = await getSession();
  return session?.role === "MASTER";
}

export async function getTenantSession(): Promise<TenantSession | null> {
  const session = await getSession();

  if (
    session?.role !== "TENANT" ||
    !session.tenantId ||
    !Number.isInteger(session.sessionVersion)
  ) {
    return null;
  }

  try {
    const tenant = await prisma.tenant.findUnique({
      where: {
        id: session.tenantId,
      },
      select: {
        isActive: true,
        sessionVersion: true,
      },
    });

    if (
      !tenant ||
      !tenant.isActive ||
      tenant.sessionVersion !== session.sessionVersion
    ) {
      return null;
    }

    return {
      ...session,
      role: "TENANT",
      tenantId: session.tenantId,
      sessionVersion: session.sessionVersion!,
    };
  } catch (error) {
    console.error("Tenant session validation failed:", error);
    return null;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  return isMasterAuthenticated();
}
