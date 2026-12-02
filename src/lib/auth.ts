import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "nova_session";

/**
 * Session signing secret. MUST be provided via the AUTH_SECRET env var.
 * There is deliberately NO hardcoded fallback — a committed default would let
 * anyone forge valid session cookies. If it is missing we fail closed.
 */
const AUTH_SECRET = process.env.AUTH_SECRET;

function getSecret(): string {
  if (!AUTH_SECRET || AUTH_SECRET.length < 32) {
    throw new Error(
      "AUTH_SECRET is not configured (must be a random string of at least 32 chars). Set it in .env.local."
    );
  }
  return AUTH_SECRET;
}

export type SessionPayload = {
  userId: string;
  name: string;
  email: string;
  role: string;
  department: string;
  exp: number;
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function signSession(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

/**
 * Maps any application route to its RBAC module name (from `role_permissions.module`).
 * Returns null for general workspace pages accessible to all authenticated users.
 */
export function getRequiredModuleForPath(pathname: string): string | null {
  if (pathname.startsWith("/crm") || pathname.startsWith("/proposals") || pathname.startsWith("/quotations")) {
    return "CRM & Sales";
  }
  if (pathname.startsWith("/clients") || pathname.startsWith("/support")) {
    return "Client Portal & Profiles";
  }
  if (pathname.startsWith("/projects") || pathname.startsWith("/follow-ups")) {
    return "Projects & Tasks";
  }
  if (pathname.startsWith("/marketing")) {
    return "SEO & Digital Ads";
  }
  if (pathname.startsWith("/finance")) {
    return "Finance & Double-Entry";
  }
  if (pathname.startsWith("/vault")) {
    return "AES-256 Credentials Vault";
  }
  if (pathname.startsWith("/hr")) {
    return "HR & Payroll";
  }
  if (pathname.startsWith("/admin")) {
    return "Administration & RBAC";
  }
  return null;
}
