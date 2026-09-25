import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import {
  createSuperAdminToken,
  getSuperAdminCredentials,
  superAdminCookieOptions,
  verifySuperAdminCredentials,
} from "@/lib/superadmin-auth";

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limited = rateLimit(`sa-login:${ip}`, 10);
  if (!limited.ok) {
    return NextResponse.json({ error: "Troppi tentativi" }, { status: 429 });
  }

  const configured = getSuperAdminCredentials();
  if (!configured.email || !configured.password) {
    return NextResponse.json(
      { error: "Superadmin non configurato sul server" },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };
  const email = String(body.email || "").trim();
  const password = String(body.password || "");

  if (!verifySuperAdminCredentials(email, password)) {
    return NextResponse.json(
      { error: "Credenziali non valide" },
      { status: 401 }
    );
  }

  const token = createSuperAdminToken(configured.email);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(superAdminCookieOptions(token));
  return res;
}
