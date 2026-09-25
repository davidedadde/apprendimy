"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function SuperadminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/superadmin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Accesso negato");
      router.replace("/superadmin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Accesso negato");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sa-login">
      <form onSubmit={(e) => void onSubmit(e)} className="sa-login-card">
        <div className="sa-login-brand">
          <div className="sa-login-mark" aria-hidden>
            <Shield size={22} strokeWidth={1.75} />
          </div>
          <div>
            <p>Apprendimy Control</p>
            <span>Console operativa riservata. Nessun accesso dallo studio.</span>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
            Email
          </span>
          <Input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
            className="h-11"
          />
        </label>

        <label className="mt-3.5 block space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
            Password
          </span>
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="h-11"
          />
        </label>

        {error && (
          <p className="mt-3 text-sm text-red-300" role="alert">
            {error}
          </p>
        )}

        <Button type="submit" className="mt-6 w-full" size="lg" disabled={busy}>
          {busy ? "Verifico…" : "Entra in console"}
        </Button>

        <p className="sa-login-foot">Sessione firmata · scade dopo 12 ore</p>
      </form>
    </div>
  );
}
