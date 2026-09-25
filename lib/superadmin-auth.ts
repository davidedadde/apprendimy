import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const SUPERADMIN_COOKIE = "apprendimy_sa";
const MAX_AGE_SEC = 60 * 60 * 12; // 12h

export type SuperAdminSession = {
  email: string;
  exp: number;
};

function signingSecret() {
  const s =
    process.env.SUPERADMIN_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.APP_ENCRYPTION_KEY ||
    "";
  if (!s || s.length < 16) {
    throw new Error("Imposta AUTH_SECRET o SUPERADMIN_SECRET");
  }
  return s;
}

export function getSuperAdminCredentials() {
  const email = String(process.env.SUPERADMIN_EMAIL || "")
    .trim()
    .toLowerCase();
  const password = String(process.env.SUPERADMIN_PASSWORD || "");
  return { email, password };
}

export function verifySuperAdminCredentials(
  email: string,
  password: string
): boolean {
  const expected = getSuperAdminCredentials();
  if (!expected.email || !expected.password) return false;
  const emailOk = email.trim().toLowerCase() === expected.email;
  const a = Buffer.from(password);
  const b = Buffer.from(expected.password);
  const passOk =
    a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
  return emailOk && passOk;
}

function sign(payload: string) {
  return createHmac("sha256", signingSecret()).update(payload).digest("base64url");
}

export function createSuperAdminToken(email: string): string {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SEC;
  const body = Buffer.from(
    JSON.stringify({ email: email.toLowerCase(), exp } satisfies SuperAdminSession)
  ).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function parseSuperAdminToken(
  token: string | undefined | null
): SuperAdminSession | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const data = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as SuperAdminSession;
    if (!data?.email || !data?.exp) return null;
    if (data.exp * 1000 < Date.now()) return null;
    const { email: expectedEmail } = getSuperAdminCredentials();
    if (!expectedEmail || data.email !== expectedEmail) return null;
    return data;
  } catch {
    return null;
  }
}

export async function requireSuperAdmin(): Promise<SuperAdminSession | null> {
  try {
    const jar = await cookies();
    return parseSuperAdminToken(jar.get(SUPERADMIN_COOKIE)?.value);
  } catch {
    return null;
  }
}

export function superAdminCookieOptions(token: string) {
  return {
    name: SUPERADMIN_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SEC,
  };
}

export function clearSuperAdminCookieOptions() {
  return {
    name: SUPERADMIN_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}
