import { NextResponse } from "next/server";
import { clearSuperAdminCookieOptions } from "@/lib/superadmin-auth";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(clearSuperAdminCookieOptions());
  return res;
}
