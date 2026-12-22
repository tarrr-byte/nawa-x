
import { cookies } from "next/headers";
import {
  verifySessionToken,
  type SessionPayload,
} from "./auth";

const COOKIE_NAME = "kitakita_admin_session";

export type TenantSession = SessionPayload & {
  role: "TENANT";
  tenantId: string;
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

  if (session?.role !== "TENANT" || !session.tenantId) {
    return null;
  }

  return {
    ...session,
    role: "TENANT",
    tenantId: session.tenantId,
  };
}

export async function isAdminAuthenticated(): Promise<boolean> {
  return isMasterAuthenticated();
}
