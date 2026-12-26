
import {
  createHmac,
  scryptSync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const SESSION_DURATION = 12 * 60 * 60;

export type SessionRole = "MASTER" | "TENANT";

export type SessionPayload = {
  role: SessionRole;
  tenantId?: string;
  sessionVersion?: number;
  iat: number;
  exp: number;
};

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET belum dikonfigurasi dengan benar.");
  }

  return secret;
}

export function hashPassword(password: string): string {
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }

  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");

  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(
  password: string,
  storedHash: string
): boolean {
  if (!password || !storedHash) return false;

  try {
    const parts = storedHash.split(":");

    if (
      parts.length !== 3 ||
      parts[0] !== "scrypt" ||
      !/^[a-f0-9]{32}$/i.test(parts[1]) ||
      !/^[a-f0-9]{128}$/i.test(parts[2])
    ) {
      return false;
    }

    const expectedHash = Buffer.from(parts[2], "hex");
    const actualHash = scryptSync(password, parts[1], 64);

    return timingSafeEqual(actualHash, expectedHash);
  } catch {
    return false;
  }
}

export function verifyAdminCredentials(
  username: string,
  password: string
): boolean {
  const adminUsername = process.env.ADMIN_USERNAME;
  const storedHash = process.env.ADMIN_PASSWORD_HASH;

  if (!adminUsername || username !== adminUsername) {
    return false;
  }

  return verifyPassword(password, storedHash ?? "");
}

export function createSessionToken(
  role: SessionRole,
  tenantId?: string,
  sessionVersion?: number
): string {
  if (role === "TENANT") {
    if (!tenantId) {
      throw new Error("Tenant ID is required.");
    }

    if (
      !Number.isInteger(sessionVersion) ||
      sessionVersion === undefined ||
      sessionVersion < 0
    ) {
      throw new Error("Valid tenant session version is required.");
    }
  }

  if (role === "MASTER" && (tenantId || sessionVersion !== undefined)) {
    throw new Error("Master session cannot contain tenant data.");
  }

  const now = Math.floor(Date.now() / 1000);

  const session: SessionPayload = {
    role,
    ...(role === "TENANT"
      ? { tenantId, sessionVersion }
      : {}),
    iat: now,
    exp: now + SESSION_DURATION,
  };

  const payload = Buffer.from(
    JSON.stringify(session)
  ).toString("base64url");

  const signature = createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined
): SessionPayload | null {
  if (!token) return null;

  try {
    const parts = token.split(".");

    if (parts.length !== 2) return null;

    const [payload, signature] = parts;

    const expectedSignature = createHmac(
      "sha256",
      getAuthSecret()
    )
      .update(payload)
      .digest();

    const actualSignature = Buffer.from(
      signature,
      "base64url"
    );

    if (
      actualSignature.length !== expectedSignature.length ||
      !timingSafeEqual(actualSignature, expectedSignature)
    ) {
      return null;
    }

    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as SessionPayload;

    const now = Math.floor(Date.now() / 1000);

    if (
      !Number.isInteger(session.iat) ||
      !Number.isInteger(session.exp) ||
      session.iat > now ||
      session.exp <= now ||
      session.exp - session.iat !== SESSION_DURATION
    ) {
      return null;
    }

    if (session.role === "MASTER") {
      if (
        session.tenantId !== undefined ||
        session.sessionVersion !== undefined
      ) {
        return null;
      }
    } else if (
      session.role === "TENANT" &&
      typeof session.tenantId === "string" &&
      session.tenantId.length > 0 &&
      Number.isInteger(session.sessionVersion) &&
      session.sessionVersion !== undefined &&
      session.sessionVersion >= 0
    ) {
      // Valid tenant session.
    } else {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}
