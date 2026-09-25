"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog, DialogSurface } from "@/components/ui/dialog";
import {
  Check,
  Copy,
  Globe,
  Link2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { CoverImagePicker, CoverStudio } from "@/components/cover-studio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  COURSE_COLORS,
  DEFAULT_COURSE_COLOR,
  normalizeCourseColor,
} from "@/lib/course-colors";
import { uploadToUserStorage } from "@/lib/storage/upload-client";
import { cn } from "@/lib/utils";

type ShareRow = {
  id: string;
  name: string | null;
  email: string;
};

type Panel = "share" | "add" | "edit" | null;

export function CourseManagePanel({
  enrollmentId,
  kind,
  visibility: initialVisibility,
  shareSlug: initialSlug,
  shareCode: initialCode,
  coverUrl: initialCover,
  accentColor: initialAccent,
  title: initialTitle = "",
  summary: initialSummary = "",
  inline = false,
}: {
  enrollmentId: string;
  kind: string;
  visibility: string;
  shareSlug: string | null;
  shareCode: string | null;
  coverUrl: string | null;
  accentColor?: string | null;
  title?: string;
  summary?: string | null;
  /** Sit next to Continua / Tutor in the hero CTA row */
  inline?: boolean;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [visibility, setVisibility] = useState(initialVisibility);
  const [slug, setSlug] = useState(initialSlug);
  const [code, setCode] = useState(initialCode);
  const [cover, setCover] = useState(initialCover);
  const [accent, setAccent] = useState(
    normalizeCourseColor(initialAccent || DEFAULT_COURSE_COLOR)
  );
  const [courseTitle, setCourseTitle] = useState(initialTitle);
  const [courseSummary, setCourseSummary] = useState(initialSummary || "");
  const [shares, setShares] = useState<ShareRow[]>([]);
  const [invite, setInvite] = useState("");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [chapters, setChapters] = useState<{ id: string; title: string }[]>(
    []
  );
  const [addMode, setAddMode] = useState<"link" | "upload">("link");
  const [storageReady, setStorageReady] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const close = () => {
    setPanel(null);
    setError(null);
    setUploadPct(null);
    setAddMode("link");
    setChapterId("");
  };

  const loadShares = useCallback(async () => {
    const res = await fetch(`/api/courses/${enrollmentId}/shares`);
    if (!res.ok) return;
    const data = await res.json();
    setShares(data.shares || []);
    if (data.shareSlug) setSlug(data.shareSlug);
    if (data.shareCode) setCode(data.shareCode);
  }, [enrollmentId]);

  useEffect(() => {
    if (panel !== "add") return;
    void fetch("/api/settings/storage")
      .then((r) => r.json())
      .then((d) => setStorageReady(Boolean(d.connected && d.ok)))
      .catch(() => setStorageReady(false));
    void fetch(`/api/courses/${enrollmentId}/chapters`)
      .then((r) => r.json())
      .then((d) => setChapters(d.chapters || []))
      .catch(() => setChapters([]));
  }, [panel, enrollmentId]);

  useEffect(() => {
    void fetch(`/api/courses/${enrollmentId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.shareCode) setCode(d.shareCode);
        if (d.shareSlug) setSlug(d.shareSlug);
        if (d.coverUrl) setCover(d.coverUrl);
        if (d.accentColor) setAccent(normalizeCourseColor(d.accentColor));
        if (typeof d.title === "string") setCourseTitle(d.title);
        if (typeof d.summary === "string" || d.summary === null) {
          setCourseSummary(d.summary || "");
        }
      })
      .catch(() => null);
  }, [enrollmentId]);

  // Open from ?manage=… or IG/context menu event
  useEffect(() => {
    const openFromQuery = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const m = params.get("manage");
        if (m === "edit" || m === "share" || m === "add") {
          setPanel(m);
          params.delete("manage");
          const qs = params.toString();
          const next = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
          window.history.replaceState({}, "", next);
        }
      } catch {
        /* ignore */
      }
    };
    openFromQuery();

    const onManage = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        enrollmentId?: string;
        panel?: Panel;
      } | null;
      if (!detail || detail.enrollmentId !== enrollmentId) return;
      if (detail.panel === "edit" || detail.panel === "share" || detail.panel === "add") {
        setPanel(detail.panel);
        setError(null);
      }
    };
    window.addEventListener("apprendimy:manage-course", onManage);
    return () =>
      window.removeEventListener("apprendimy:manage-course", onManage);
  }, [enrollmentId]);

  useEffect(() => {
    if (panel === "share") void loadShares();
  }, [panel, loadShares]);


  async function setVis(next: "private" | "public") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${enrollmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setVisibility(data.visibility);
      if (data.shareSlug) setSlug(data.shareSlug);
      if (data.shareCode) setCode(data.shareCode);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    } finally {
      setBusy(false);
    }
  }

  async function ensureInvite() {
    setBusy(true);
    try {
      const res = await fetch(`/api/courses/${enrollmentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ensureInviteLink: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setSlug(data.shareSlug);
      setCode(data.shareCode);
      await navigator.clipboard.writeText(
        `${window.location.origin}${data.invitePath}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    } finally {
      setBusy(false);
    }
  }

  async function rotateCode() {
    setBusy(true);
    try {
      const res = await fetch(`/api/courses/${enrollmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rotateShareCode: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setCode(data.shareCode);
      setSlug(data.shareSlug);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    } finally {
      setBusy(false);
    }
  }

  async function addPerson(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const isEmail = invite.includes("@");
      const res = await fetch(`/api/courses/${enrollmentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEmail ? { email: invite } : { username: invite }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setInvite("");
      await loadShares();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore");
    } finally {
      setBusy(false);
    }
  }

  async function removeShare(shareId: string) {
    setBusy(true);
    try {
      await fetch(`/api/courses/${enrollmentId}/shares/${shareId}`, {
        method: "DELETE",
      });
      await loadShares();
    } finally {
      setBusy(false);
    }
  }

  async function addLesson(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setUploadPct(null);
    try {
      let mediaUrl = url.trim();
      if (addMode === "upload") {
        const file = fileRef.current?.files?.[0];
        if (!file) throw new Error("Scegli un file video da caricare.");
        if (!storageReady) {
          throw new Error(
            "Collega uno storage privato in Impostazioni → Spazio dati."
          );
        }
        setUploadPct(0);
        const uploaded = await uploadToUserStorage(file, "video", setUploadPct);
        mediaUrl = uploaded.publicUrl;
        if (!title.trim()) {
          setTitle(file.name.replace(/\.[^.]+$/, ""));
        }
      }

      const res = await fetch(`/api/courses/${enrollmentId}/lessons`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: mediaUrl,
          title:
            title.trim() ||
            (addMode === "upload"
              ? fileRef.current?.files?.[0]?.name.replace(/\.[^.]+$/, "")
              : undefined),
          author,
          chapterId: chapterId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setUrl("");
      setTitle("");
      setAuthor("");
      setChapterId("");
      if (fileRef.current) fileRef.current.value = "";
      close();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore");
    } finally {
      setBusy(false);
      setUploadPct(null);
    }
  }

  async function setCoverUrl(next: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${enrollmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverUrl: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setCover(data.coverUrl);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function saveCourseDetails(e: React.FormEvent) {
    e.preventDefault();
    const nextTitle = courseTitle.trim();
    if (!nextTitle) {
      setError("Il nome del corso è obbligatorio.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${enrollmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: nextTitle,
          summary: courseSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setCourseTitle(data.title || nextTitle);
      setCourseSummary(data.summary || "");
      router.refresh();
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore");
    } finally {
      setBusy(false);
    }
  }

  async function setAccentColor(next: string) {
    const color = normalizeCourseColor(next);
    setAccent(color);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${enrollmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accentColor: color }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setAccent(normalizeCourseColor(data.accentColor));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    } finally {
      setBusy(false);
    }
  }

  function openCoverStudio() {
    setError(null);
    setPanel(null);
    setStudioOpen(true);
  }

  function openCoverPicker() {
    setError(null);
    setPanel(null);
    setPickerOpen(true);
  }

  function reopenEdit() {
    setStudioOpen(false);
    setPickerOpen(false);
    setPanel("edit");
  }

  const publicUrl = slug ? `/c/${slug}` : null;

  return (
    <>
      <div
        className={cn(
          "flex flex-wrap items-center",
          inline ? "mt-4 gap-0.5 -ml-2" : "mt-5 gap-2"
        )}
      >
        <Trigger
          active={panel === "share"}
          onClick={() => setPanel("share")}
          icon={visibility === "public" ? Globe : Lock}
          label={visibility === "public" ? "Pubblico" : "Condividi"}
          size={inline ? "ghost" : "sm"}
        />
        {kind === "custom" && (
          <Trigger
            active={panel === "add"}
            onClick={() => setPanel("add")}
            icon={Plus}
            label="Aggiungi lezione"
            size={inline ? "ghost" : "sm"}
          />
        )}
        <Trigger
          active={panel === "edit"}
          onClick={() => setPanel("edit")}
          icon={Pencil}
          label="Modifica"
          size={inline ? "ghost" : "sm"}
        />
      </div>

      <Modal
        busy={busy}
        open={panel === "share"}
        onClose={close}
        title="Condivisione"
        subtitle="Privato con invitati, oppure pubblico su Esplora."
      >
        {error && <p className="mb-3 text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Seg
            active={visibility === "private"}
            onClick={() => void setVis("private")}
            disabled={busy}
            icon={Lock}
            label="Privato"
          />
          <Seg
            active={visibility === "public"}
            onClick={() => void setVis("public")}
            disabled={busy}
            icon={Globe}
            label="Pubblico · Esplora"
          />
        </div>

        {visibility === "public" && publicUrl && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-full bg-black/40 px-3 py-2 font-mono text-[11px] text-zinc-400">
              {publicUrl}
            </code>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(
                  `${window.location.origin}${publicUrl}`
                );
                setCopied(true);
                setTimeout(() => setCopied(false), 1400);
              }}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copiato" : "Copia"}
            </Button>
          </div>
        )}

        {visibility === "private" && (
          <div className="mt-5 space-y-4">
            <p className="text-xs leading-relaxed text-zinc-500">
              Invita per email o nome utente, oppure genera un link protetto da
              codice.
            </p>
            <form onSubmit={addPerson} className="flex gap-2">
              <div className="relative flex-1">
                <UserPlus className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
                <Input
                  className="h-10 pl-9 text-sm"
                  value={invite}
                  onChange={(e) => setInvite(e.target.value)}
                  placeholder="email@… oppure nome utente"
                />
              </div>
              <Button type="submit" size="sm" disabled={busy || !invite.trim()}>
                Invita
              </Button>
            </form>

            {shares.length > 0 && (
              <ul className="max-h-40 space-y-1 overflow-y-auto">
                {shares.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between rounded-xl bg-white/[0.03] px-3 py-2 text-sm"
                  >
                    <span className="truncate text-zinc-300">
                      {s.name || s.email}
                      <span className="ml-2 text-xs text-zinc-600">
                        {s.email}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void removeShare(s.id)}
                      className="rounded-full p-1.5 text-zinc-600 hover:text-red-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap gap-2 border-t border-white/5 pt-4">
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void ensureInvite()}
              >
                <Link2 className="h-3.5 w-3.5" />
                {copied ? "Link copiato" : "Copia link + codice"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void rotateCode()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Nuovo codice
              </Button>
              {code && (
                <span className="self-center font-mono text-[11px] text-zinc-500">
                  {code}
                </span>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        busy={busy}
        open={panel === "add"}
        onClose={close}
        title="Aggiungi lezione"
        subtitle="Link YouTube / URL, oppure carica un video privato sul tuo storage."
      >
        {error && <p className="mb-3 text-sm text-red-300">{error}</p>}
        <div className="mb-4 flex flex-wrap gap-2">
          <Seg
            active={addMode === "link"}
            onClick={() => setAddMode("link")}
            disabled={busy}
            icon={Link2}
            label="Link"
          />
          <Seg
            active={addMode === "upload"}
            onClick={() => setAddMode("upload")}
            disabled={busy}
            icon={Upload}
            label="Carica file"
          />
        </div>
        <form onSubmit={(e) => void addLesson(e)} className="space-y-3">
          {addMode === "link" ? (
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
              <Input
                className="h-11 pl-9 text-sm"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://youtube.com/… oppure .mp4"
                required
                autoFocus
              />
            </div>
          ) : (
            <div className="space-y-2">
              {!storageReady && (
                <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[12px] leading-relaxed text-amber-200">
                  Per caricare video privati collega uno storage (R2 / S3) in{" "}
                  <a
                    href="/settings?tab=storage"
                    className="underline underline-offset-2"
                  >
                    Impostazioni → Spazio dati
                  </a>
                  .
                </p>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/*"
                className="block w-full text-[12px] text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-[12px] file:font-medium file:text-white"
                required
                disabled={!storageReady || busy}
              />
              {uploadPct != null && (
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-zinc-500">
                    <span>Upload</span>
                    <span className="font-mono">{uploadPct}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${uploadPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              className="h-10 text-sm"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Titolo (opz.)"
            />
            <Input
              className="h-10 text-sm"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Autore (opz.)"
            />
          </div>
          {chapters.length > 0 && (
            <label className="block space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                Capitolo
              </span>
              <select
                className="flex h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-zinc-200"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
              >
                <option value="">Senza capitolo</option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={close}>
              Annulla
            </Button>
            <Button
              type="submit"
              disabled={
                busy ||
                (addMode === "link" ? !url.trim() : !storageReady)
              }
            >
              <Plus className="h-3.5 w-3.5" />
              {busy
                ? uploadPct != null
                  ? `Carico ${uploadPct}%…`
                  : "Attendi…"
                : "Aggiungi"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        busy={busy}
        open={panel === "edit"}
        onClose={close}
        title="Modifica corso"
        subtitle="Nome, descrizione, colore e copertina."
      >
        {error && <p className="mb-3 text-sm text-red-300">{error}</p>}

        <form onSubmit={(e) => void saveCourseDetails(e)} className="space-y-5">
          <div>
            <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Nome del corso
            </label>
            <Input
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              maxLength={120}
              placeholder="Es. Analisi 1 — ripasso"
              required
              className="h-11"
            />
          </div>

          <div>
            <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Descrizione
            </label>
            <Textarea
              value={courseSummary}
              onChange={(e) => setCourseSummary(e.target.value)}
              maxLength={800}
              rows={3}
              placeholder="Di cosa parla questo percorso…"
              className="min-h-[96px]"
            />
          </div>

          <div>
            <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Colore del corso
            </p>
            <div className="flex flex-wrap gap-2">
              {COURSE_COLORS.map((c) => {
                const active = accent.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={busy}
                    title={c.label}
                    aria-label={c.label}
                    onClick={() => void setAccentColor(c.hex)}
                    className={cn(
                      "relative h-8 w-8 rounded-full transition",
                      active
                        ? "ring-2 ring-white ring-offset-2 ring-offset-[#0c0c0c]"
                        : "ring-1 ring-white/10 hover:ring-white/30"
                    )}
                    style={{ background: c.hex }}
                  >
                    {active && (
                      <Check
                        className="absolute inset-0 m-auto h-3.5 w-3.5"
                        style={{
                          color:
                            c.id === "white" ||
                            c.id === "lime" ||
                            c.id === "amber"
                              ? "#000"
                              : "#fff",
                        }}
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-zinc-600">
              Usato per progresso, badge e miniature delle lezioni.
            </p>
          </div>

          <div>
            <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Copertina
            </p>
            <div className="cover-edit-row">
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cover} alt="" className="cover-edit-preview" />
              ) : (
                <div className="cover-edit-preview cover-edit-preview--empty">
                  Nessuna copertina
                </div>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={openCoverPicker}
                className="cover-edit-add"
                aria-label="Cerca o carica un’immagine"
                title="Cerca o carica un’immagine"
              >
                <Plus className="h-6 w-6" />
              </button>
            </div>
            <p className="mt-2 text-[11px] text-zinc-600">
              Il + apre Cerca (link esterno) o Carica sul tuo R2/S3 se collegato.
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={close}>
              Chiudi
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={openCoverStudio}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Crea copertina
            </Button>
            <Button type="submit" disabled={busy || !courseTitle.trim()}>
              Salva
            </Button>
          </div>
        </form>
      </Modal>

      <CoverStudio
        open={studioOpen}
        onClose={reopenEdit}
        initialTitle={courseTitle}
        accentHint={accent}
        onSave={async (dataUrl) => {
          await setCoverUrl(dataUrl);
        }}
      />

      <CoverImagePicker
        open={pickerOpen}
        onClose={reopenEdit}
        onPick={async (imageUrl) => {
          await setCoverUrl(imageUrl);
        }}
      />
    </>
  );
}

function Trigger({
  active,
  onClick,
  icon: Icon,
  label,
  size = "sm",
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Lock;
  label: string;
  size?: "sm" | "lg" | "ghost";
}) {
  if (size === "ghost") {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium transition",
          active
            ? "bg-white/10 text-white"
            : "text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-200"
        )}
      >
        <Icon className="h-3 w-3" />
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium transition",
        size === "lg"
          ? "h-12 gap-2 px-5 text-sm font-semibold"
          : "px-3 py-1.5 text-xs",
        active
          ? "border-white/20 bg-white text-black"
          : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/18 hover:bg-white/[0.06] hover:text-zinc-200"
      )}
    >
      <Icon className={size === "lg" ? "h-3.5 w-3.5" : "h-3 w-3"} />
      {label}
    </button>
  );
}

function Seg({
  active,
  onClick,
  disabled,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  icon: typeof Lock;
  label: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium",
        active ? "bg-white text-black" : "bg-white/5 text-zinc-400"
      )}
    >
      <Icon className="h-3 w-3" />
      {label}
    </button>
  );
}

function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  busy,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  busy?: boolean;
}) {
  return <DialogSurface busy={busy} open={open} onClose={onClose} title={title} description={subtitle} className="course-management-dialog">{children}</DialogSurface>;

}

export function DeleteLessonButton({
  lessonId,
  enrollmentId,
}: {
  lessonId: string;
  enrollmentId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(
        `/api/courses/${enrollmentId}/lessons/${lessonId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Errore");
      }
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eliminazione non riuscita.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <button
      type="button"
      disabled={busy}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setError(null); setOpen(true);
      }}
      className="lesson-delete"
      aria-label="Elimina lezione"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
    <ConfirmDialog open={open} onClose={() => setOpen(false)} onConfirm={() => void remove()} title="Eliminare questa lezione?" description="La lezione verrà rimossa dal percorso. Non potrai annullare questa operazione." busy={busy} error={error} />
    </>
  );
}
