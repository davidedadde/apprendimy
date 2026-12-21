import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

/** Sends signed-out visitors to the login page, then back where they were. */
export default auth((req) => {
  if (req.auth?.user) return NextResponse.next();
  const login = new URL("/login", req.nextUrl);
  login.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(login);
});

/**
 * Pages that need an account. /explore and /dispensa are public.
 * API routes check the user themselves.
 */
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/onboarding/:path*",
    "/plans/:path*",
    "/study/:path*",
    "/watch/:path*",
    "/practice/:path*",
    "/tutor/:path*",
    "/settings/:path*",
    "/docs/:path*",
  ],
};
