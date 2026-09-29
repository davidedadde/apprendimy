import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const path = request.nextUrl.pathname;
      // Superadmin area uses its own cookie auth — never require studio session
      if (path.startsWith("/superadmin") || path.startsWith("/api/superadmin")) {
        return true;
      }
      const isLoggedIn = !!auth?.user;
      const isProtected =
        path.startsWith("/onboarding") ||
        path.startsWith("/plans") ||
        path.startsWith("/study") ||
        path.startsWith("/watch") ||
        path.startsWith("/practice") ||
        path.startsWith("/tutor") ||
        path.startsWith("/settings") ||
        path.startsWith("/dashboard") ||
        path.startsWith("/explore") ||
        path.startsWith("/dispensa") ||
        path.startsWith("/docs");

      if (isProtected) return isLoggedIn;
      if (isLoggedIn && (path === "/login" || path === "/signup")) {
        return Response.redirect(new URL("/dashboard", request.nextUrl));
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.email = user.email;
        token.name = user.name;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub as string;
        session.user.email = (token.email as string) || "";
        session.user.name = (token.name as string) || null;
      }
      return session;
    },
  },
  trustHost: true,
} satisfies NextAuthConfig;
