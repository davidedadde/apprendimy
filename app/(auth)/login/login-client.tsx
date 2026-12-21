"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { PasswordField } from "@/components/auth/password-field";
import { AuthShell } from "@/components/auth/auth-shell";
import { safeNextPath } from "@/lib/utils";

export default function LoginClient() {
  const router = useRouter();
  const search = useSearchParams();
  const next = safeNextPath(search.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (res?.error) throw new Error("Email o password non validi");
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Accesso non riuscito. Controlla email e password."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      mode="login"
      eyebrow="Accedi"
      title="Bentornato."
      subtitle="Entra nel tuo spazio di studio e riprendi percorsi, appunti e tutor."
      footer={
        <>
          Non hai un account?{" "}
          <Link href="/signup">Registrati gratis</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="auth-fields" aria-busy={loading}>
        <div className="auth-field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            placeholder="nome@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
          />
        </div>
        <div className="auth-field">
          <label htmlFor="login-password">Password</label>
          <PasswordField
            id="login-password"
            type="password"
            placeholder="La tua password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
        </div>
        {error ? <p className="auth-error" role="alert">{error}</p> : null}
        <button type="submit" className="auth-submit" disabled={loading}>
          {loading ? "Accesso…" : "Continua"}
          {loading ? <Loader2 size={17} className="auth-spinner" aria-hidden="true" /> : <ArrowUpRight size={17} aria-hidden="true" />}
        </button>
      </form>
    </AuthShell>
  );
}
