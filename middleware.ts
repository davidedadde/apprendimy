import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  if (req.nextUrl.pathname === "/sw.js") {
    return new NextResponse(null, { status: 204 });
  }
  return NextResponse.next();
});

/** Page routes that need session / authorized() — APIs auth in-handler. */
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
    "/explore/:path*",
    "/dispensa/:path*",
    "/docs/:path*",
    "/login",
    "/signup",
  ],
};
