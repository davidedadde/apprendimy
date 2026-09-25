"use client";

import { SessionProvider } from "next-auth/react";
import { MotionConfig } from "framer-motion";

/** App/auth only — keep marketing pages free of session + motion runtime. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false} refetchInterval={0}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </SessionProvider>
  );
}
