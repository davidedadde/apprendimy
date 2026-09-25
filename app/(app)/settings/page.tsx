"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { signOut } from "next-auth/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Check,
  ChevronRight,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  Play,
  Shield,
  Sparkles,
  Unplug,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_PREFERENCES,
  type UserPreferences,
} from "@/lib/preferences";
import { cn } from "@/lib/utils";

const TABS = [
  "overview",
  "account",
  "studio",
  "player",
  "ai",
  "storage",
  "notifications",
  "security",
] as const;

type Tab = (typeof TABS)[number];

function isTab(v: string | null): v is Tab {
  return TABS.includes(v as Tab);
}

const NAV: { id: Tab; label: string; icon: typeof User }[] = [
  { id: "overview", label: "Panoramica", icon: LayoutDashboard },
  { id: "account", label: "Account", icon: User },
  { id: "studio", label: "Studio", icon: Monitor },
  { id: "player", label: "Player", icon: Play },
  { id: "ai", label: "Intelligenza AI", icon: Sparkles },
  { id: "storage", label: "Spazio dati", icon: HardDrive },
  { id: "notifications", label: "Notifiche", icon: Bell },
  { id: "security", label: "Sicurezza", icon: Shield },
];

const QUICK_JUMPS: { tab: Tab; label: string }[] = [
  { tab: "account", label: "Profilo e accesso" },
  { tab: "studio", label: "Preferenze di studio" },
  { tab: "player", label: "Video e lezioni" },
  { tab: "ai", label: "Modelli e chiavi API" },
  { tab: "storage", label: "Spazio e attività" },
  { tab: "notifications", label: "Email e promemoria" },
  { tab: "security", label: "Password e privacy" },
];

type Usage = {
  courses: number;
  lessons: number;
  artifacts: number;
  votes: number;
  completedLessons: number;
  publicCourses: number;
  tutorThreads: number;
  estimatedMb: number;
  softLimitMb: number;
};

type PrivateStorage = {
  connected: boolean;
  provider: "r2" | "s3" | "other" | null;
  endpoint: string | null;
  region: string | null;
  bucket: string | null;
  accessKeyMasked: string | null;
  publicBaseUrl: string | null;
  quotaGb: number;
  usedBytes: number;
  usedMb: number;
  availableBytes: number | null;
  availableMb: number | null;
  objectCount: number;
  ok: boolean;
  error: string | null;
  encryptionReady?: boolean;
};

type AiModelUsageRow = {
  provider: string;
  modelId: string;
  label: string;
  hint: string | null;
  requests: number;
  successes: number;
  failures: number;
  failovers: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  lastUsedAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  coolingMs: number;
};

type AiUsageSummary = {
  provider: string | null;
  defaultModel: string | null;
  preferredModel: string | null;
  effectiveModel: string | null;
  catalog: { id: string; label: string; hint: string }[];
  models: AiModelUsageRow[];
  totals: {
    requests: number;
    successes: number;
    failures: number;
    failovers: number;
    tokens: number;
  };
};

function readPref<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function writePref(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

const PATH_DEPTH_LABELS: Record<UserPreferences["defaultPathDepth"], string> =
  {
    light: "Leggero",
    balanced: "Equilibrato",
    deep: "Approfondito",
  };

const TUTOR_STYLE_LABELS: Record<UserPreferences["tutorStyle"], string> = {
  balanced: "Bilanciato",
  concise: "Conciso",
  socratic: "Socratico",
};

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-zinc-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Carico impostazioni…
        </div>
      }
    >
      <SettingsPageInner />
    </Suspense>
  );
}

function SettingsPageInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [tab, setTabState] = useState<Tab>("overview");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [platformAi, setPlatformAi] = useState(true);
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [prefsDirty, setPrefsDirty] = useState(false);

  const [openaiKey, setOpenaiKey] = useState("");
  const [openaiMasked, setOpenaiMasked] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [usage, setUsage] = useState<Usage | null>(null);
  const [privateStorage, setPrivateStorage] = useState<PrivateStorage | null>(
    null
  );
  const [storageForm, setStorageForm] = useState({
    provider: "r2" as "r2" | "s3" | "other",
    endpoint: "",
    region: "auto",
    bucket: "",
    accessKeyId: "",
    secretAccessKey: "",
    publicBaseUrl: "",
    quotaGb: "10",
  });
  const [aiUsage, setAiUsage] = useState<AiUsageSummary | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [booting, setBooting] = useState(true);

  const flash = useCallback((ok: string | null, err: string | null = null) => {
    setStatus(ok);
    setError(err);
  }, []);

  const setTab = useCallback(
    (next: Tab) => {
      setTabState(next);
      flash(null);
      const params = new URLSearchParams(window.location.search);
      params.set("tab", next);
      const qs = params.toString();
      window.history.replaceState(
        null,
        "",
        qs ? `${pathname}?${qs}` : pathname
      );
    },
    [flash, pathname]
  );

  useEffect(() => {
    const fromUrl = searchParams.get("tab");
    if (isTab(fromUrl)) setTabState(fromUrl);
  }, [searchParams]);

  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", prefs.reduceMotion);
  }, [prefs.reduceMotion]);

  useEffect(() => {
    void (async () => {
      try {
        const [profile, keys, usageRes, aiRes, storageRes] = await Promise.all([
          fetch("/api/settings/profile").then(async (r) => {
            if (!r.ok)
              throw new Error(
                "Impossibile caricare il profilo. Ricarica la pagina e riprova."
              );
            return r.json();
          }),
          fetch("/api/settings/keys").then((r) => r.json()),
          fetch("/api/settings/usage").then((r) => r.json()),
          fetch("/api/settings/ai-usage").then((r) => r.json()),
          fetch("/api/settings/storage").then((r) => r.json()),
        ]);
        setName(profile.name || "");
        setEmail(profile.email || "");
        setPlatformAi(Boolean(profile.platformAi));
        setMemberSince(profile.memberSince || null);
        if (profile.preferences) setPrefs(profile.preferences);
        setOpenaiMasked(keys.openaiMasked || null);
        if (!usageRes.error) setUsage(usageRes);
        if (!aiRes.error) setAiUsage(aiRes);
        if (!storageRes.encryptionReady && storageRes.error) {
          /* show later in storage tab */
        }
        setPrivateStorage(storageRes as PrivateStorage);
        if (storageRes.connected) {
          setStorageForm((f) => ({
            ...f,
            provider: storageRes.provider || "r2",
            endpoint: storageRes.endpoint || "",
            region: storageRes.region || "auto",
            bucket: storageRes.bucket || "",
            publicBaseUrl: storageRes.publicBaseUrl || "",
            quotaGb: String(storageRes.quotaGb || 10),
            accessKeyId: "",
            secretAccessKey: "",
          }));
        }
        if (keys.error) flash(null, keys.error);
      } catch (e) {
        flash(
          null,
          e instanceof Error ? e.message : "Controlla la connessione e riprova."
        );
      } finally {
        setBooting(false);
      }
    })();
  }, [flash]);

  const initials = useMemo(
    () => (name || email || "A").slice(0, 1).toUpperCase(),
    [name, email]
  );

  const memberLabel = useMemo(() => {
    if (!memberSince) return null;
    return new Date(memberSince).toLocaleDateString("it-IT", {
      month: "long",
      year: "numeric",
    });
  }, [memberSince]);

  const effectiveModelLabel = useMemo(() => {
    const id =
      prefs.preferredAiModel ||
      aiUsage?.effectiveModel ||
      aiUsage?.defaultModel;
    if (!id) return "Predefinito piattaforma";
    const fromCatalog = aiUsage?.catalog.find((m) => m.id === id);
    return fromCatalog?.label ?? id;
  }, [prefs.preferredAiModel, aiUsage]);

  const storagePct = useMemo(() => {
    if (!usage) return 0;
    return Math.min(100, (usage.estimatedMb / usage.softLimitMb) * 100);
  }, [usage]);

  function patchPrefs(partial: Partial<UserPreferences>) {
    setPrefs((p) => ({ ...p, ...partial }));
    setPrefsDirty(true);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    flash(null);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore profilo");
      flash("Profilo aggiornato.");
      router.refresh();
    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function savePrefs() {
    setLoading(true);
    flash(null);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: prefs }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore preferenze");
      if (data.preferences) setPrefs(data.preferences);
      writePref("apprendimy:rate", prefs.playerSpeed);
      writePref("apprendimy:cc", prefs.captionsDefault);
      setPrefsDirty(false);
      flash("Preferenze salvate.");
    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function savePreferredModel(modelId: string | null) {
    const next = {
      ...prefs,
      preferredAiModel: modelId,
    };
    setPrefs(next);
    setLoading(true);
    flash(null);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore salvataggio modello");
      if (data.preferences) setPrefs(data.preferences);
      setAiUsage((prev) =>
        prev
          ? {
              ...prev,
              preferredModel: data.preferences?.preferredAiModel || null,
              effectiveModel:
                data.preferences?.preferredAiModel || prev.defaultModel,
            }
          : prev
      );
      flash("Modello predefinito aggiornato.");
    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function saveKeys(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    flash(null);
    try {
      const res = await fetch("/api/settings/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          openaiKey: openaiKey || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore salvataggio chiave");
      if (data.openaiMasked) {
        setOpenaiMasked(data.openaiMasked);
        setOpenaiKey("");
      }
      flash("Chiave salvata in modo cifrato.");
    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function removeKey(provider: "openai") {
    setLoading(true);
    flash(null);
    try {
      const res = await fetch(`/api/settings/keys?provider=${provider}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOpenaiMasked(null);
      flash("OpenAI personale rimossa.");
    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function savePrivateStorage(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    flash(null);
    try {
      const res = await fetch("/api/settings/storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: storageForm.provider,
          endpoint: storageForm.endpoint,
          region: storageForm.region,
          bucket: storageForm.bucket,
          accessKeyId: storageForm.accessKeyId || undefined,
          secretAccessKey: storageForm.secretAccessKey || undefined,
          publicBaseUrl: storageForm.publicBaseUrl || null,
          quotaGb: Number(storageForm.quotaGb) || 10,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Connessione fallita");
      setPrivateStorage(data);
      setStorageForm((f) => ({
        ...f,
        accessKeyId: "",
        secretAccessKey: "",
        endpoint: data.endpoint || f.endpoint,
        bucket: data.bucket || f.bucket,
        region: data.region || f.region,
        publicBaseUrl: data.publicBaseUrl || "",
        quotaGb: String(data.quotaGb || 10),
        provider: data.provider || f.provider,
      }));
      flash(
        data.corsConfigured === false
          ? "Storage collegato. CORS non impostato automaticamente: le copertine funzionano; per video grandi usa «Abilita CORS»."
          : "Storage privato collegato."
      );    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function saveStorageQuota() {
    setLoading(true);
    flash(null);
    try {
      const res = await fetch("/api/settings/storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "patch",
          quotaGb: Number(storageForm.quotaGb) || 10,
          publicBaseUrl: storageForm.publicBaseUrl || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Salvataggio fallito");
      setPrivateStorage(data);
      flash("Quota storage aggiornata.");
    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function enableStorageCors() {
    setLoading(true);
    flash(null);
    try {
      const res = await fetch("/api/settings/storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "cors" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "CORS non impostato");
      flash("CORS abilitato sul bucket. Ora puoi caricare anche video grandi dal browser.");
    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function disconnectStorage() {
    if (
      !window.confirm(
        "Scollegare lo storage? I file già caricati restano sul tuo bucket; Apprendimy non potrà più caricarne di nuovi finché non lo ricolleghi."
      )
    ) {
      return;
    }
    setLoading(true);
    flash(null);
    try {
      const res = await fetch("/api/settings/storage", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setPrivateStorage({
        connected: false,
        provider: null,
        endpoint: null,
        region: null,
        bucket: null,
        accessKeyMasked: null,
        publicBaseUrl: null,
        quotaGb: 10,
        usedBytes: 0,
        usedMb: 0,
        availableBytes: null,
        availableMb: null,
        objectCount: 0,
        ok: false,
        error: null,
      });
      setStorageForm({
        provider: "r2",
        endpoint: "",
        region: "auto",
        bucket: "",
        accessKeyId: "",
        secretAccessKey: "",
        publicBaseUrl: "",
        quotaGb: "10",
      });
      flash("Storage scollegato.");
    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function refreshPrivateStorage() {
    setLoading(true);
    try {
      const res = await fetch("/api/settings/storage");
      const data = await res.json();
      setPrivateStorage(data);
    } finally {
      setLoading(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      flash(null, "Le nuove password non coincidono.");
      return;
    }
    setLoading(true);
    flash(null);
    try {
      const res = await fetch("/api/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore password");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      flash("Password aggiornata.");
    } catch (err) {
      flash(null, err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function onSignOut() {
    await signOut({ redirect: false });
    router.push("/");
    router.refresh();
  }

  if (booting) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-zinc-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Carico impostazioni…
      </div>
    );
  }

  return (
    <div className="settings-studio pb-24 app-enter">
      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-accent">
        Il tuo spazio
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-[2.5rem]">
        Impostazioni
      </h1>
      <p className="mt-2 max-w-xl text-sm text-zinc-500">
        Panoramica, studio, player, AI, spazio dati e sicurezza — tutto ciò che
        serve per personalizzare Apprendimy.
      </p>

      <div className="settings-layout">
        <aside className="settings-navigation" aria-label="Sezioni impostazioni">
          {NAV.map((item) => (
            <button
              key={item.id}
              aria-current={tab === item.id ? "page" : undefined}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-left text-[13px] transition",
                tab === item.id
                  ? "bg-white/[0.08] font-semibold text-white"
                  : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200"
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {item.label}
            </button>
          ))}
        </aside>

        <div className="min-w-0 space-y-5">
          <AnimatePresence mode="wait">
            {(status || error) && (
              <motion.p
                role={error ? "alert" : "status"}
                key={error || status}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={cn(
                  "rounded-2xl border px-4 py-3 text-sm",
                  error
                    ? "border-red-500/20 bg-red-500/10 text-red-300"
                    : "border-accent/20 bg-accent/10 text-accent"
                )}
              >
                {error || status}
              </motion.p>
            )}
          </AnimatePresence>

          {tab === "overview" && (
            <>
              <Card>
                <SectionEyebrow icon={LayoutDashboard} label="Panoramica" />
                <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-white to-zinc-200 text-xl font-black text-black shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-semibold tracking-tight">
                      {name || "Utente"}
                    </p>
                    <p className="truncate text-sm text-zinc-500">{email}</p>
                    {memberLabel && (
                      <p className="mt-1 text-[11px] text-zinc-600">
                        Membro da {memberLabel}
                      </p>
                    )}
                  </div>
                  <span className="inline-flex w-fit rounded-full bg-accent/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-accent">
                    Studente
                  </span>
                </div>

                <div className="mt-8 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-600">
                      Obiettivo settimanale
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
                      {prefs.weeklyGoalHours}
                      <span className="ml-1 text-base text-zinc-500">h</span>
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-600">
                      {PATH_DEPTH_LABELS[prefs.defaultPathDepth]} ·{" "}
                      {TUTOR_STYLE_LABELS[prefs.tutorStyle]}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-600">
                      Modello AI
                    </p>
                    <p className="mt-2 inline-flex max-w-full items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1.5 text-[12px] font-semibold text-accent">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{effectiveModelLabel}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("ai")}
                      className="mt-2 text-[11px] text-zinc-500 underline-offset-2 hover:text-zinc-300 hover:underline"
                    >
                      Cambia modello
                    </button>
                  </div>
                </div>

                {usage && (
                  <div className="mt-6">
                    <StorageMeter
                      estimatedMb={usage.estimatedMb}
                      softLimitMb={usage.softLimitMb}
                      pct={storagePct}
                    />
                    <button
                      type="button"
                      onClick={() => setTab("storage")}
                      className="mt-2 text-[11px] text-zinc-500 underline-offset-2 hover:text-zinc-300 hover:underline"
                    >
                      Dettaglio spazio dati
                    </button>
                  </div>
                )}
              </Card>

              <Card>
                <h3 className="text-[14px] font-semibold text-white">
                  Vai alla sezione
                </h3>
                <p className="mt-1 text-[12px] text-zinc-600">
                  Accesso rapido alle aree più usate.
                </p>
                <ul className="mt-4 divide-y divide-white/[0.06] rounded-2xl border border-white/[0.06]">
                  {QUICK_JUMPS.map((q) => (
                    <li key={q.tab}>
                      <button
                        type="button"
                        onClick={() => setTab(q.tab)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-white/[0.03]"
                      >
                        <span className="text-[13px] font-medium text-zinc-200">
                          {q.label}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-zinc-600" />
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}

          {tab === "account" && (
            <>
              <Card>
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-b from-white to-zinc-200 text-xl font-black text-black shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-semibold tracking-tight">
                      {name || "Utente"}
                    </p>
                    <p className="truncate text-sm text-zinc-500">{email}</p>
                    {memberLabel && (
                      <p className="mt-1 text-[11px] text-zinc-600">
                        Membro da {memberLabel}
                      </p>
                    )}
                  </div>
                </div>
              </Card>

              <Card>
                <SectionEyebrow icon={User} label="Profilo" />
                <form onSubmit={saveProfile} className="mt-6 space-y-5">
                  <Field label="Nome visualizzato">
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Il tuo nome"
                      maxLength={80}
                    />
                  </Field>
                  <Field
                    label="Email"
                    hint="Gestita da Auth.js — non modificabile qui."
                  >
                    <Input value={email} disabled readOnly />
                  </Field>
                  <div className="flex justify-end pt-2">
                    <Button type="submit" disabled={loading || !name.trim()}>
                      {loading ? "Salvataggio…" : "Salva profilo"}
                    </Button>
                  </div>
                </form>
              </Card>

              <Card>
                <SectionEyebrow icon={LogOut} label="Accesso" />
                <p className="mt-3 text-sm text-zinc-500">
                  Esci da Apprendimy su questo dispositivo. I tuoi percorsi e i
                  progressi restano salvati nel cloud.
                </p>
                <div className="mt-6">
                  <Button type="button" variant="secondary" onClick={onSignOut}>
                    <LogOut className="h-4 w-4" />
                    Esci dall&apos;account
                  </Button>
                </div>
              </Card>
            </>
          )}

          {tab === "studio" && (
            <Card>
              <SectionEyebrow icon={Monitor} label="Studio" />
              <p className="mt-3 text-sm text-zinc-500">
                Lingua, ritmo e stile del tutor — come vuoi studiare di default.
              </p>

              <div className="mt-8 space-y-8">
                <PrefBlock title="Lingua interfaccia">
                  <Segmented
                    value={prefs.locale}
                    onChange={(v) => patchPrefs({ locale: v as "it" | "en" })}
                    options={[
                      { id: "it", label: "Italiano" },
                      { id: "en", label: "English" },
                    ]}
                  />
                </PrefBlock>

                <PrefBlock
                  title="Lingua contenuti"
                  hint="Default per i nuovi percorsi generati con AI."
                >
                  <Segmented
                    value={prefs.contentLanguage}
                    onChange={(v) =>
                      patchPrefs({
                        contentLanguage: v as "it" | "en" | "mix",
                      })
                    }
                    options={[
                      { id: "it", label: "Italiano" },
                      { id: "en", label: "English" },
                      { id: "mix", label: "Mix" },
                    ]}
                  />
                </PrefBlock>

                <PrefBlock
                  title={`Obiettivo settimanale · ${prefs.weeklyGoalHours}h`}
                  hint="Ti aiuta a tenere il ritmo (con promemoria opzionali)."
                >
                  <input
                    type="range"
                    min={1}
                    max={20}
                    step={1}
                    value={prefs.weeklyGoalHours}
                    onChange={(e) =>
                      patchPrefs({ weeklyGoalHours: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--accent,#c8f06a)]"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-zinc-600">
                    <span>1h</span>
                    <span>20h</span>
                  </div>
                </PrefBlock>

                <PrefBlock
                  title="Profondità percorsi AI"
                  hint="Quanto esteso è un nuovo percorso di default."
                >
                  <Segmented
                    value={prefs.defaultPathDepth}
                    onChange={(v) =>
                      patchPrefs({
                        defaultPathDepth: v as UserPreferences["defaultPathDepth"],
                      })
                    }
                    options={[
                      { id: "light", label: "Leggero" },
                      { id: "balanced", label: "Equilibrato" },
                      { id: "deep", label: "Approfondito" },
                    ]}
                  />
                </PrefBlock>

                <PrefBlock
                  title="Stile del tutor"
                  hint="Come risponde l’assistente nelle chat di studio."
                >
                  <Segmented
                    value={prefs.tutorStyle}
                    onChange={(v) =>
                      patchPrefs({
                        tutorStyle: v as UserPreferences["tutorStyle"],
                      })
                    }
                    options={[
                      { id: "balanced", label: "Bilanciato" },
                      { id: "concise", label: "Conciso" },
                      { id: "socratic", label: "Socratico" },
                    ]}
                  />
                </PrefBlock>

                <div className="border-t border-white/[0.06] pt-6">
                  <ToggleRow
                    title="Riduci animazioni"
                    description="Meno motion nell’interfaccia — utile se preferisci calma visiva."
                    checked={prefs.reduceMotion}
                    onChange={(v) => patchPrefs({ reduceMotion: v })}
                  />
                </div>
              </div>
            </Card>
          )}

          {tab === "player" && (
            <Card>
              <SectionEyebrow icon={Play} label="Player" />
              <p className="mt-3 text-sm text-zinc-500">
                Comportamento predefinito quando guardi le lezioni. Le scelte
                locali del player si sincronizzano al salvataggio.
              </p>

              <div className="mt-8 space-y-8">
                <PrefBlock title="Velocità di riproduzione">
                  <Segmented
                    value={String(prefs.playerSpeed)}
                    onChange={(v) =>
                      patchPrefs({ playerSpeed: Number(v) })
                    }
                    options={[
                      { id: "0.75", label: "0.75×" },
                      { id: "1", label: "1×" },
                      { id: "1.25", label: "1.25×" },
                      { id: "1.5", label: "1.5×" },
                      { id: "1.75", label: "1.75×" },
                      { id: "2", label: "2×" },
                    ]}
                  />
                </PrefBlock>

                <div className="space-y-3 border-t border-white/[0.06] pt-6">
                  <ToggleRow
                    title="Sottotitoli attivi"
                    description="Apri i video con i caption accesi, quando disponibili."
                    checked={prefs.captionsDefault}
                    onChange={(v) => patchPrefs({ captionsDefault: v })}
                  />
                  <ToggleRow
                    title="Lezione successiva automatica"
                    description="Passa alla lezione seguente quando quella corrente termina."
                    checked={prefs.autoplayNextLesson}
                    onChange={(v) => patchPrefs({ autoplayNextLesson: v })}
                  />
                  <ToggleRow
                    title="Apri appunti di studio"
                    description="Mostra il pannello note appena entri in una lezione."
                    checked={prefs.openStudyNotesDefault}
                    onChange={(v) =>
                      patchPrefs({ openStudyNotesDefault: v })
                    }
                  />
                </div>

                <p className="text-[11px] text-zinc-600">
                  Salvataggio locale attuale: velocità{" "}
                  <span className="font-mono text-zinc-400">
                    {readPref("apprendimy:rate", prefs.playerSpeed)}×
                  </span>
                  , sottotitoli{" "}
                  <span className="text-zinc-400">
                    {readPref("apprendimy:cc", prefs.captionsDefault)
                      ? "sì"
                      : "no"}
                  </span>
                  .
                </p>
              </div>
            </Card>
          )}

          {tab === "ai" && (
            <>
              <Card>
                <SectionEyebrow icon={Sparkles} label="Piattaforma AI" />
                <p className="mt-3 text-sm text-zinc-400">
                  Di default usiamo Groq (GPT-OSS e Qwen, gratuiti) incluso in
                  Apprendimy
                  {platformAi ? (
                    <span className="text-accent"> · attivo</span>
                  ) : (
                    <span className="text-zinc-600"> · non configurato</span>
                  )}
                  . Puoi scegliere un modello preferito o collegare una chiave
                  OpenAI opzionale solo per Whisper.
                </p>
              </Card>

              <Card>
                <SectionEyebrow icon={Sparkles} label="Modello predefinito" />
                <p className="mt-3 text-sm text-zinc-500">
                  Usato per tutor, percorsi e generazione. Se il modello
                  scelto raggiunge i limiti, Apprendimy effettua un failover
                  automatico.
                </p>
                {aiUsage?.catalog?.length ? (
                  <ul className="mt-6 space-y-2">
                    {aiUsage.catalog.map((m) => {
                      const selected =
                        (prefs.preferredAiModel ||
                          aiUsage.defaultModel ||
                          "") === m.id;
                      const isPlatformDefault = m.id === aiUsage.defaultModel;
                      return (
                        <li key={m.id}>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() =>
                              void savePreferredModel(
                                isPlatformDefault ? null : m.id
                              )
                            }
                            className={cn(
                              "flex w-full items-start gap-3 rounded-2xl border px-4 py-3.5 text-left transition",
                              selected
                                ? "border-accent/35 bg-accent/10"
                                : "border-white/[0.07] bg-white/[0.02] hover:border-white/14 hover:bg-white/[0.04]",
                              loading && "opacity-60"
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                                selected
                                  ? "border-accent bg-accent text-black"
                                  : "border-white/20"
                              )}
                            >
                              {selected && (
                                <Check className="h-2.5 w-2.5" strokeWidth={3} />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="text-[14px] font-semibold tracking-tight text-white">
                                  {m.label}
                                </span>
                                {isPlatformDefault && (
                                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                                    Default piattaforma
                                  </span>
                                )}
                              </span>
                              <span className="mt-0.5 block text-[12px] text-zinc-500">
                                {m.hint}
                              </span>
                              <span className="mt-1 block truncate font-mono text-[11px] text-zinc-600">
                                {m.id}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-zinc-500">
                    Nessun modello disponibile al momento.
                  </p>
                )}
                {aiUsage?.provider && (
                  <p className="mt-4 text-[12px] text-zinc-600">
                    Provider attivo:{" "}
                    <span className="font-medium text-zinc-400">
                      {aiUsage.provider}
                    </span>
                    {aiUsage.effectiveModel && (
                      <>
                        {" "}
                        · in uso{" "}
                        <span className="font-mono text-zinc-400">
                          {prefs.preferredAiModel || aiUsage.effectiveModel}
                        </span>
                      </>
                    )}
                  </p>
                )}
              </Card>

              <Card>
                <SectionEyebrow icon={Sparkles} label="Utilizzo modelli" />
                <p className="mt-3 text-sm text-zinc-500">
                  Statistiche sui modelli usati sul tuo account, inclusi i
                  failover automatici.
                </p>
                {aiUsage && (
                  <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Stat label="Richieste" value={aiUsage.totals.requests} />
                    <Stat label="Successi" value={aiUsage.totals.successes} />
                    <Stat label="Errori" value={aiUsage.totals.failures} />
                    <Stat
                      label="Failover"
                      value={aiUsage.totals.failovers}
                      hint={`${aiUsage.totals.tokens.toLocaleString("it-IT")} token`}
                    />
                  </ul>
                )}
              </Card>

              <Card>
                <h3 className="text-[14px] font-semibold text-white">
                  Dettaglio per modello
                </h3>
                {!aiUsage ? (
                  <p className="mt-4 text-sm text-zinc-500">
                    Nessun dato ancora. Usa il tutor o genera un percorso.
                  </p>
                ) : (
                  <ul className="mt-5 space-y-3">
                    {aiUsage.models.map((m) => {
                      const cooling = m.coolingMs > 0;
                      return (
                        <li
                          key={`${m.provider}:${m.modelId}`}
                          className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold tracking-tight text-white">
                                {m.label}
                              </p>
                              <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-600">
                                {m.provider} · {m.modelId}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider",
                                cooling
                                  ? "bg-amber-500/15 text-amber-300"
                                  : m.requests > 0
                                    ? "bg-accent/15 text-accent"
                                    : "bg-white/[0.06] text-zinc-500"
                              )}
                            >
                              {cooling
                                ? `Pausa ${Math.ceil(m.coolingMs / 1000)}s`
                                : m.requests > 0
                                  ? "Attivo"
                                  : "Mai usato"}
                            </span>
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <MiniStat label="Richieste" value={m.requests} />
                            <MiniStat label="OK" value={m.successes} />
                            <MiniStat label="Errori" value={m.failures} />
                            <MiniStat label="Failover" value={m.failovers} />
                          </div>
                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-600">
                            <span>
                              Token:{" "}
                              <span className="tabular-nums text-zinc-400">
                                {m.totalTokens.toLocaleString("it-IT")}
                              </span>
                            </span>
                            {m.lastUsedAt && (
                              <span>
                                Ultimo uso:{" "}
                                {new Date(m.lastUsedAt).toLocaleString("it-IT", {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            )}
                            {m.lastError && (
                              <span
                                className="text-red-300/80"
                                title={m.lastError}
                              >
                                Ultimo errore: {m.lastError.slice(0, 80)}
                                {m.lastError.length > 80 ? "…" : ""}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              <Card>
                <SectionEyebrow icon={KeyRound} label="OpenAI Whisper (opzionale)" />
                <p className="mt-3 text-sm text-zinc-500">
                  I modelli chat restano su Groq. Puoi collegare una chiave
                  OpenAI solo come fallback Whisper per media non-YouTube.
                  Resta cifrata sul server.
                </p>

                <form onSubmit={saveKeys} className="mt-8 space-y-5">
                  <Field
                    label="OpenAI (Whisper)"
                    hint={
                      openaiMasked
                        ? `Attiva: ${openaiMasked}`
                        : "Fallback se Groq Whisper non è disponibile."
                    }
                  >
                    <Input
                      type="password"
                      placeholder="sk-… chiave OpenAI"
                      value={openaiKey}
                      onChange={(e) => setOpenaiKey(e.target.value)}
                      autoComplete="off"
                    />
                  </Field>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      type="submit"
                      disabled={loading || !openaiKey}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {loading ? "Salvataggio…" : "Collega API"}
                    </Button>
                    {openaiMasked && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={loading}
                        onClick={() => void removeKey("openai")}
                      >
                        Rimuovi OpenAI
                      </Button>
                    )}
                  </div>
                </form>
              </Card>
            </>
          )}

          {tab === "storage" && (
            <>
              <Card>
                <SectionEyebrow icon={HardDrive} label="Dati su Apprendimy" />
                <p className="mt-3 text-sm text-zinc-500">
                  Metadata leggeri sul tuo account (percorsi, appunti, transcript).
                  I video pesanti restano sul link originale oppure sul tuo
                  storage privato.
                </p>

                {usage && (
                  <>
                    <div className="mt-6">
                      <StorageMeter
                        estimatedMb={usage.estimatedMb}
                        softLimitMb={usage.softLimitMb}
                        pct={storagePct}
                        label="Stima dati piattaforma"
                      />
                    </div>

                    <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                      <Stat
                        label="Percorsi"
                        value={usage.courses}
                        hint={`${usage.publicCourses} pubblici`}
                      />
                      <Stat label="Lezioni" value={usage.lessons} />
                      <Stat
                        label="Riassunti / transcript"
                        value={usage.artifacts}
                      />
                      <Stat
                        label="Lezioni completate"
                        value={usage.completedLessons}
                      />
                      <Stat label="Upvote dati" value={usage.votes} />
                      <Stat
                        label="Chat tutor"
                        value={usage.tutorThreads}
                        hint="Thread salvati"
                      />
                    </ul>
                  </>
                )}
              </Card>

              <Card>
                <SectionEyebrow
                  icon={HardDrive}
                  label="Storage privato (R2 / S3)"
                />
                <p className="mt-3 text-sm text-zinc-500">
                  Collega un bucket S3-compatibile (Cloudflare R2, AWS S3, MinIO…)
                  per ospitare copertine, file e videocorsi privati caricati da
                  te. Le credenziali restano cifrate sul server.
                </p>

                {privateStorage?.connected && (
                  <div className="mt-6 space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 font-bold uppercase tracking-wider",
                          privateStorage.ok
                            ? "bg-accent/15 text-accent"
                            : "bg-amber-500/15 text-amber-300"
                        )}
                      >
                        {privateStorage.ok ? "Collegato" : "Errore connessione"}
                      </span>
                      <span className="font-mono text-zinc-500">
                        {privateStorage.provider} · {privateStorage.bucket}
                      </span>
                      {privateStorage.accessKeyMasked && (
                        <span className="font-mono text-zinc-600">
                          {privateStorage.accessKeyMasked}
                        </span>
                      )}
                    </div>
                    {privateStorage.error && (
                      <p className="text-[12px] text-amber-300" role="alert">
                        {privateStorage.error}
                      </p>
                    )}
                    <StorageMeter
                      estimatedMb={privateStorage.usedMb}
                      softLimitMb={Math.round(privateStorage.quotaGb * 1024)}
                      pct={Math.min(
                        100,
                        privateStorage.quotaGb > 0
                          ? (privateStorage.usedBytes /
                              (privateStorage.quotaGb * 1024 * 1024 * 1024)) *
                              100
                          : 0
                      )}
                      label="Spazio sul tuo bucket"
                      detail={
                        privateStorage.availableMb != null
                          ? `${privateStorage.objectCount} file · disponibili ${formatBytes(privateStorage.availableBytes || 0)}`
                          : undefined
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={loading}
                        onClick={() => void refreshPrivateStorage()}
                      >
                        Aggiorna utilizzo
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={loading}
                        onClick={() => void enableStorageCors()}
                      >
                        Abilita CORS
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={loading}
                        onClick={() => void disconnectStorage()}
                      >
                        <Unplug className="h-3.5 w-3.5" />
                        Scollega
                      </Button>
                    </div>
                    <p className="text-[11px] leading-relaxed text-zinc-600">
                      Le copertine e i file piccoli salgono via Apprendimy (senza
                      CORS). Per video grandi dal browser serve CORS sul bucket:
                      usa «Abilita CORS» oppure in Cloudflare R2 → Settings → CORS
                      permetti PUT/GET da qualsiasi origine.
                    </p>                  </div>
                )}

                <form
                  onSubmit={(e) => void savePrivateStorage(e)}
                  className="mt-8 space-y-4"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Provider">
                      <select
                        className="flex h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-zinc-200"
                        value={storageForm.provider}
                        onChange={(e) =>
                          setStorageForm((f) => ({
                            ...f,
                            provider: e.target.value as "r2" | "s3" | "other",
                          }))
                        }
                      >
                        <option value="r2">Cloudflare R2</option>
                        <option value="s3">Amazon S3</option>
                        <option value="other">Altro (S3-compatibile)</option>
                      </select>
                    </Field>
                    <Field
                      label="Quota dichiarata (GB)"
                      hint="Usata per mostrare lo spazio disponibile (R2 non espone la quota via API)."
                    >
                      <Input
                        type="number"
                        min={0.1}
                        step={0.1}
                        value={storageForm.quotaGb}
                        onChange={(e) =>
                          setStorageForm((f) => ({
                            ...f,
                            quotaGb: e.target.value,
                          }))
                        }
                      />
                    </Field>
                  </div>
                  <Field
                    label="Endpoint"
                    hint="Es. https://<accountid>.r2.cloudflarestorage.com"
                  >
                    <Input
                      value={storageForm.endpoint}
                      onChange={(e) =>
                        setStorageForm((f) => ({
                          ...f,
                          endpoint: e.target.value,
                        }))
                      }
                      placeholder="https://….r2.cloudflarestorage.com"
                      required={!privateStorage?.connected}
                      autoComplete="off"
                    />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Bucket">
                      <Input
                        value={storageForm.bucket}
                        onChange={(e) =>
                          setStorageForm((f) => ({
                            ...f,
                            bucket: e.target.value,
                          }))
                        }
                        placeholder="apprendimy-media"
                        required={!privateStorage?.connected}
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Region" hint="Per R2 di solito auto">
                      <Input
                        value={storageForm.region}
                        onChange={(e) =>
                          setStorageForm((f) => ({
                            ...f,
                            region: e.target.value,
                          }))
                        }
                        placeholder="auto"
                        autoComplete="off"
                      />
                    </Field>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field
                      label="Access Key ID"
                      hint={
                        privateStorage?.accessKeyMasked
                          ? `Attiva: ${privateStorage.accessKeyMasked}`
                          : undefined
                      }
                    >
                      <Input
                        value={storageForm.accessKeyId}
                        onChange={(e) =>
                          setStorageForm((f) => ({
                            ...f,
                            accessKeyId: e.target.value,
                          }))
                        }
                        placeholder={
                          privateStorage?.connected
                            ? "Lascia vuoto per non cambiare"
                            : "Access Key"
                        }
                        required={!privateStorage?.connected}
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Secret Access Key">
                      <Input
                        type="password"
                        value={storageForm.secretAccessKey}
                        onChange={(e) =>
                          setStorageForm((f) => ({
                            ...f,
                            secretAccessKey: e.target.value,
                          }))
                        }
                        placeholder={
                          privateStorage?.connected
                            ? "Lascia vuoto per non cambiare"
                            : "Secret Key"
                        }
                        required={!privateStorage?.connected}
                        autoComplete="off"
                      />
                    </Field>
                  </div>
                  <Field
                    label="URL pubblico / CDN (opzionale)"
                    hint="Dominio custom R2 o CDN davanti al bucket, per link diretti ai video."
                  >
                    <Input
                      value={storageForm.publicBaseUrl}
                      onChange={(e) =>
                        setStorageForm((f) => ({
                          ...f,
                          publicBaseUrl: e.target.value,
                        }))
                      }
                      placeholder="https://media.tuodominio.com"
                      autoComplete="off"
                    />
                  </Field>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button type="submit" disabled={loading}>
                      <HardDrive className="h-3.5 w-3.5" />
                      {loading
                        ? "Verifico…"
                        : privateStorage?.connected
                          ? "Aggiorna credenziali"
                          : "Collega e verifica"}
                    </Button>
                    {privateStorage?.connected && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={loading}
                        onClick={() => void saveStorageQuota()}
                      >
                        Salva quota / URL pubblico
                      </Button>
                    )}
                  </div>
                </form>
              </Card>

              <Card>
                <h3 className="text-[14px] font-semibold text-white">
                  Cosa memorizziamo
                </h3>
                <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-zinc-500">
                  <li>· Profilo, preferenze e chiavi API (cifrate)</li>
                  <li>· Percorsi, lezioni, progressi e voti Explore</li>
                  <li>· Transcript, riassunti e conversazioni con il tutor</li>
                  <li>
                    · Con storage privato: video/file/copertine restano sul tuo
                    bucket R2/S3 — Apprendimy tiene solo i link
                  </li>
                </ul>
              </Card>
            </>
          )}

          {tab === "notifications" && (
            <Card>
              <SectionEyebrow icon={Bell} label="Notifiche" />
              <p className="mt-3 text-sm text-zinc-500">
                Scegli cosa vuoi ricevere. Le preferenze sono sul tuo account;
                l’invio email si attiva progressivamente.
              </p>

              <div className="mt-8 space-y-3">
                <ToggleRow
                  title="Promemoria di studio"
                  description="Un nudge quando sei sotto l’obiettivo settimanale."
                  checked={prefs.notifyStudyReminders}
                  onChange={(v) => patchPrefs({ notifyStudyReminders: v })}
                />
                <ToggleRow
                  title="Digest settimanale"
                  description="Cosa hai studiato e cosa riprendere — ogni lunedì."
                  checked={prefs.notifyWeeklyDigest}
                  onChange={(v) => patchPrefs({ notifyWeeklyDigest: v })}
                />
                <ToggleRow
                  title="Novità prodotto"
                  description="Feature nuove e miglioramenti utili, senza spam."
                  checked={prefs.notifyProductUpdates}
                  onChange={(v) => patchPrefs({ notifyProductUpdates: v })}
                />
                <ToggleRow
                  title="Ore silenziose"
                  description="Niente notifiche tra le 22:00 e le 08:00."
                  checked={prefs.quietHours}
                  onChange={(v) => patchPrefs({ quietHours: v })}
                />
              </div>
            </Card>
          )}

          {tab === "security" && (
            <>
              <Card>
                <SectionEyebrow icon={Lock} label="Password" />
                <form onSubmit={changePassword} className="mt-6 space-y-4">
                  <Field label="Password attuale">
                    <Input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                    />
                  </Field>
                  <Field label="Nuova password" hint="Minimo 6 caratteri.">
                    <Input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </Field>
                  <Field label="Conferma nuova password">
                    <Input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </Field>
                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      disabled={
                        loading ||
                        !currentPassword ||
                        newPassword.length < 6 ||
                        !confirmPassword
                      }
                    >
                      {loading ? "Aggiorno…" : "Cambia password"}
                    </Button>
                  </div>
                </form>
              </Card>

              <Card>
                <SectionEyebrow icon={LogOut} label="Sessione" />
                <p className="mt-3 text-sm text-zinc-500">
                  Esci da questo dispositivo. I tuoi percorsi restano al sicuro
                  sul server.
                </p>
                <div className="mt-6">
                  <Button type="button" variant="secondary" onClick={onSignOut}>
                    <LogOut className="h-4 w-4" />
                    Chiudi sessione
                  </Button>
                </div>
              </Card>

              <Card>
                <SectionEyebrow icon={Shield} label="Privacy" />
                <p className="mt-3 text-[13px] leading-relaxed text-zinc-500">
                  I tuoi dati di studio restano associati al tuo account e non
                  vengono venduti a terzi. Le chiavi API personali sono cifrate
                  a riposo. Puoi richiedere la cancellazione dell’account
                  contattando il supporto.
                </p>
              </Card>
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {prefsDirty && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed inset-x-0 bottom-0 z-50 border-t border-white/[0.08] bg-[#0a0a0b]/95 px-4 py-4 backdrop-blur-md"
          >
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
              <div>
                <p className="text-[13px] font-semibold text-white">
                  Modifiche non salvate
                </p>
                <p className="text-[11px] text-zinc-500">
                  Studio, player e notifiche — salva per applicarle ovunque.
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loading}
                  onClick={() => {
                    setPrefsDirty(false);
                    void fetch("/api/settings/profile")
                      .then((r) => r.json())
                      .then((profile) => {
                        if (profile.preferences) setPrefs(profile.preferences);
                      });
                    flash(null);
                  }}
                >
                  Annulla
                </Button>
                <Button
                  type="button"
                  disabled={loading}
                  onClick={() => void savePrefs()}
                >
                  {loading ? "Salvataggio…" : "Salva preferenze"}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function StorageMeter({
  estimatedMb,
  softLimitMb,
  pct,
  label = "Stima utilizzo",
  detail,
}: {
  estimatedMb: number;
  softLimitMb: number;
  pct: number;
  label?: string;
  detail?: string;
}) {
  return (
    <>
      <div className="mb-2 flex items-baseline justify-between gap-3 text-[12px]">
        <span className="text-zinc-500">{label}</span>
        <span className="font-mono tabular-nums text-zinc-300">
          {estimatedMb} MB
          <span className="text-zinc-600"> / {softLimitMb} MB</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full bg-accent transition-all"
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>
      {detail && (
        <p className="mt-2 text-[11px] text-zinc-600">{detail}</p>
      )}
    </>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="settings-panel">{children}</div>;
}

function SectionEyebrow({
  icon: Icon,
  label,
}: {
  icon: typeof User;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
      <Icon className="h-3.5 w-3.5" strokeWidth={2} />
      {label}
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
        {label}
      </span>
      <div className="mt-2">{children}</div>
      {hint && <p className="mt-1.5 text-[11px] text-zinc-600">{hint}</p>}
    </label>
  );
}

function PrefBlock({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-white">{title}</p>
      {hint && <p className="mt-0.5 text-[12px] text-zinc-600">{hint}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

function Segmented({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { id: string; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-full bg-white/[0.03] p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition",
            value === o.id
              ? "bg-white text-black"
              : "text-zinc-500 hover:text-zinc-200"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3.5 text-left transition hover:border-white/12"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-white">
          {title}
        </span>
        <span className="mt-0.5 block text-[12px] leading-snug text-zinc-500">
          {description}
        </span>
      </span>
      <span
        className={cn(
          "relative flex h-7 w-12 shrink-0 items-center rounded-full transition",
          checked ? "bg-accent" : "bg-white/10"
        )}
      >
        <span
          className={cn(
            "absolute flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition",
            checked ? "left-6 text-black" : "left-1 text-zinc-400"
          )}
        >
          {checked && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
      </span>
    </button>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <li className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-600">
        {label}
      </p>
      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[11px] text-zinc-600">{hint}</p>}
    </li>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white/[0.03] px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-zinc-600">
        {label}
      </p>
      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-zinc-200">
        {value}
      </p>
    </div>
  );
}
