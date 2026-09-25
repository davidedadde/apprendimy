"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { PasswordField } from "@/components/auth/password-field";
import { AuthShell } from "@/components/auth/auth-shell";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registrazione non riuscita");

      const login = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (login?.error) throw new Error("Account creato, ma accesso fallito");

      router.push("/onboarding");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Registrazione non riuscita."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      mode="signup"
      eyebrow="Crea account"
      title="Inizia gratis."
      subtitle="Dai spazio alla tua curiosità. Crea il tuo account e inizia a imparare, gratuitamente."
      footer={
        <>
          Hai già un account? <Link href="/login">Accedi</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="auth-fields" aria-busy={loading}>
        <div className="auth-field">
          <label htmlFor="signup-name">Nome</label>
          <input
            id="signup-name"
            placeholder="Come ti chiami"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoComplete="name"
          />
        </div>
        <div className="auth-field">
          <label htmlFor="signup-email">Email</label>
          <input
            id="signup-email"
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
          <label htmlFor="signup-password">Password</label>
          <PasswordField
            id="signup-password"
            type="password"
            placeholder="Minimo 6 caratteri"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            autoComplete="new-password"
            aria-describedby="password-hint"
          />
        </div>
        <p id="password-hint" className="auth-field-hint">Usa almeno 6 caratteri. Scegli una password unica.</p>
        {error ? <p className="auth-error" role="alert">{error}</p> : null}
        <button type="submit" className="auth-submit" disabled={loading}>
          {loading ? "Creazione…" : "Crea account"}
          {loading ? <Loader2 size={17} className="auth-spinner" aria-hidden="true" /> : <ArrowUpRight size={17} aria-hidden="true" />}
        </button>
      </form>
    </AuthShell>
  );
}
