"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Sparkles, Upload } from "lucide-react";
import { DialogSurface } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uploadToUserStorage } from "@/lib/storage/upload-client";
import { cn } from "@/lib/utils";

const PALETTES = [
  { id: "lime", a: "#c8f06a", b: "#1a2610", ink: "#0c1208" },
  { id: "ocean", a: "#7dd3fc", b: "#0c1924", ink: "#061018" },
  { id: "violet", a: "#c084fc", b: "#1a1024", ink: "#0e0816" },
  { id: "amber", a: "#fbbf24", b: "#241a08", ink: "#140e04" },
  { id: "rose", a: "#fb7185", b: "#241016", ink: "#14080c" },
  { id: "mint", a: "#6ee7b7", b: "#0f1f18", ink: "#07120c" },
  { id: "mono", a: "#e7e5e4", b: "#141414", ink: "#0a0a0a" },
];

const LAYOUTS = [
  { id: "bold", label: "Bold" },
  { id: "split", label: "Split" },
  { id: "orb", label: "Orb" },
  { id: "stack", label: "Stack" },
] as const;

type LayoutId = (typeof LAYOUTS)[number]["id"];

export function CoverStudio({
  open,
  onClose,
  onSave,
  initialTitle,
  accentHint,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (dataUrl: string) => void | Promise<void>;
  initialTitle: string;
  accentHint?: string | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [title, setTitle] = useState(initialTitle.slice(0, 48) || "Il mio corso");
  const [subtitle, setSubtitle] = useState("Apprendimy");
  const [paletteId, setPaletteId] = useState(PALETTES[0].id);
  const [layout, setLayout] = useState<LayoutId>("bold");
  const [busy, setBusy] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(initialTitle.slice(0, 48) || "Il mio corso");
    setError(null);
    if (accentHint) {
      const match = PALETTES.find(
        (p) => p.a.toLowerCase() === accentHint.toLowerCase()
      );
      if (match) setPaletteId(match.id);
    }
    void fetch("/api/settings/storage")
      .then((r) => r.json())
      .then((d) => setStorageReady(Boolean(d.connected && d.ok)))
      .catch(() => setStorageReady(false));
  }, [open, initialTitle, accentHint]);

  const palette = useMemo(
    () => PALETTES.find((p) => p.id === paletteId) || PALETTES[0],
    [paletteId]
  );

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawCover(ctx, canvas.width, canvas.height, {
      title,
      subtitle,
      palette,
      layout,
    });
  }, [open, title, subtitle, palette, layout]);

  async function save() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy(true);
    setError(null);
    try {
      if (storageReady) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), "image/jpeg", 0.88)
        );
        if (!blob) throw new Error("Impossibile generare l’immagine");
        const safe =
          (title.trim() || "copertina")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-zA-Z0-9._-]+/g, "-")
            .slice(0, 48) || "copertina";
        const file = new File([blob], `${safe}.jpg`, { type: "image/jpeg" });
        const uploaded = await uploadToUserStorage(file, "cover");
        await onSave(uploaded.publicUrl);
      } else {
        await onSave(canvas.toDataURL("image/jpeg", 0.88));
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Salvataggio fallito");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogSurface
      open={open}
      onClose={onClose}
      title="Crea copertina"
      busy={busy}
      className="cover-studio-dialog"
    >
      <div className="cover-studio">
        <div className="cover-studio-preview">
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            aria-label="Anteprima copertina"
          />
        </div>

        <div className="cover-studio-controls">
          <label>
            <span>Titolo sulla copertina</span>
            <Input
              value={title}
              maxLength={48}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Titolo"
            />
          </label>
          <label>
            <span>Sottotitolo</span>
            <Input
              value={subtitle}
              maxLength={32}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Es. Studio · 2026"
            />
          </label>

          <div>
            <p className="cover-studio-label">Palette</p>
            <div className="cover-studio-palettes">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-label={p.id}
                  aria-pressed={paletteId === p.id}
                  onClick={() => setPaletteId(p.id)}
                  className={cn(paletteId === p.id && "is-active")}
                  style={{
                    background: `linear-gradient(135deg, ${p.a}, ${p.b})`,
                  }}
                >
                  {paletteId === p.id && <Check size={14} strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="cover-studio-label">Layout</p>
            <div className="cover-studio-layouts">
              {LAYOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={layout === l.id}
                  onClick={() => setLayout(l.id)}
                  className={cn(layout === l.id && "is-active")}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {storageReady && (
          <p className="mt-3 text-[11px] text-zinc-600">
            Verrà caricata sul tuo storage privato (R2 / S3).
          </p>
        )}

        {error && (
          <p className="mt-3 text-sm text-red-300" role="alert">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Annulla
          </Button>
          <Button type="button" disabled={busy || !title.trim()} onClick={() => void save()}>
            <Sparkles className="h-3.5 w-3.5" />
            Usa questa copertina
          </Button>
        </div>
      </div>
    </DialogSurface>
  );
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    title: string;
    subtitle: string;
    palette: (typeof PALETTES)[number];
    layout: LayoutId;
  }
) {
  const { title, subtitle, palette, layout } = opts;
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (layout === "split") {
    grad.addColorStop(0, palette.b);
    grad.addColorStop(0.45, palette.b);
    grad.addColorStop(0.45, palette.a);
    grad.addColorStop(1, palette.a);
  } else {
    grad.addColorStop(0, palette.b);
    grad.addColorStop(1, mix(palette.b, palette.a, 0.35));
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Decorative shapes
  ctx.save();
  if (layout === "orb" || layout === "bold") {
    ctx.beginPath();
    ctx.fillStyle = withAlpha(palette.a, layout === "orb" ? 0.9 : 0.22);
    ctx.arc(w * 0.82, h * 0.28, layout === "orb" ? 160 : 220, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = withAlpha(palette.a, 0.12);
    ctx.arc(w * 0.12, h * 0.85, 140, 0, Math.PI * 2);
    ctx.fill();
  }
  if (layout === "stack") {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = withAlpha(palette.a, 0.12 + i * 0.08);
      roundRect(ctx, 70 + i * 28, 90 + i * 22, w * 0.42, h * 0.55, 28);
      ctx.fill();
    }
  }
  if (layout === "split") {
    ctx.fillStyle = withAlpha("#000", 0.15);
    ctx.fillRect(0, 0, w * 0.45, h);
  }
  ctx.restore();

  // Brand
  ctx.fillStyle = layout === "split" ? palette.ink : withAlpha(palette.a, 0.85);
  ctx.font = "600 22px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("APPRENDIMY", 64, 72);

  // Title
  const titleColor = layout === "split" ? palette.ink : "#f4f7ee";
  ctx.fillStyle = titleColor;
  ctx.font = "650 64px ui-sans-serif, system-ui, sans-serif";
  const lines = wrapText(ctx, title || "Corso", w * (layout === "split" ? 0.38 : 0.62));
  let y = layout === "stack" ? h * 0.42 : h * 0.48;
  for (const line of lines.slice(0, 3)) {
    ctx.fillText(line, 64, y);
    y += 74;
  }

  // Subtitle
  ctx.fillStyle = layout === "split" ? withAlpha(palette.ink, 0.7) : withAlpha("#fff", 0.55);
  ctx.font = "500 24px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(subtitle || "", 64, Math.min(h - 56, y + 18));
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxW) line = next;
    else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function withAlpha(hex: string, a: number) {
  const n = hex.replace("#", "");
  const full = n.length === 3 ? n.split("").map((c) => c + c).join("") : n;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function mix(a: string, b: string, t: number) {
  const pa = a.replace("#", "");
  const pb = b.replace("#", "");
  const fa = pa.length === 3 ? pa.split("").map((c) => c + c).join("") : pa;
  const fb = pb.length === 3 ? pb.split("").map((c) => c + c).join("") : pb;
  const mixCh = (i: number) =>
    Math.round(
      parseInt(fa.slice(i, i + 2), 16) * (1 - t) +
        parseInt(fb.slice(i, i + 2), 16) * t
    );
  return `rgb(${mixCh(0)},${mixCh(2)},${mixCh(4)})`;
}

/** Search remote images (Openverse) + paste URL, or upload to private R2/S3. */
export function CoverImagePicker({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (url: string) => void | Promise<void>;
}) {
  const [mode, setMode] = useState<"search" | "upload">("search");
  const [query, setQuery] = useState("");
  const [url, setUrl] = useState("");
  const [results, setResults] = useState<
    { id: string; url: string; thumb: string; title: string }[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setUrl("");
      setResults([]);
      setError(null);
      setMode("search");
      setUploadPct(null);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    void fetch("/api/settings/storage")
      .then((r) => r.json())
      .then((d) => setStorageReady(Boolean(d.connected && d.ok)))
      .catch(() => setStorageReady(false));
  }, [open]);

  async function search(e?: FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/covers/search?q=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ricerca fallita");
      setResults(data.results || []);
      if (!(data.results || []).length) {
        setError("Nessuna immagine trovata. Prova altre parole o incolla un URL.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ricerca non disponibile");
    } finally {
      setLoading(false);
    }
  }

  async function pick(next: string) {
    setBusy(true);
    setError(null);
    try {
      await onPick(next);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "URL non valido");
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Scegli un’immagine (JPG, PNG, WebP…).");
      return;
    }
    if (file.size > 40 * 1024 * 1024) {
      setError("L’immagine non può superare i 40 MB.");
      return;
    }
    setBusy(true);
    setError(null);
    setUploadPct(0);
    try {
      const uploaded = await uploadToUserStorage(file, "cover", setUploadPct);
      await onPick(uploaded.publicUrl);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload fallito");
    } finally {
      setBusy(false);
      setUploadPct(null);
    }
  }

  return (
    <DialogSurface
      open={open}
      onClose={onClose}
      title="Copertina"
      busy={busy || loading}
      className="cover-picker-dialog"
    >
      {storageReady && (
        <div className="app-segmented mb-4" aria-label="Metodo copertina">
          <button
            type="button"
            aria-pressed={mode === "search"}
            disabled={busy}
            onClick={() => {
              setMode("search");
              setError(null);
            }}
          >
            Cerca
          </button>
          <button
            type="button"
            aria-pressed={mode === "upload"}
            disabled={busy}
            onClick={() => {
              setMode("upload");
              setError(null);
            }}
          >
            Carica
          </button>
        </div>
      )}

      {mode === "upload" && storageReady ? (
        <div className="space-y-3">
          <p className="text-sm text-zinc-500">
            Carica un’immagine sul tuo storage privato (R2 / S3). Verrà usata
            come copertina del corso o della lezione.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/*"
            className="block w-full text-[12px] text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-[12px] file:font-medium file:text-white"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadFile(file);
            }}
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
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            {busy ? "Carico…" : "Scegli file"}
          </Button>
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm text-zinc-500">
            Cerca una foto libera da diritti oppure incolla un link diretto
            all’immagine.
            {storageReady
              ? " Oppure passa a Carica per hostarla sul tuo bucket."
              : " Resta un URL esterno: non salviamo il file."}
          </p>

          <form onSubmit={(e) => void search(e)} className="flex gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Es. programmazione desk, matematica…"
              className="h-11"
            />
            <Button type="submit" disabled={loading || !query.trim()}>
              Cerca
            </Button>
          </form>

          <div className="mt-4 flex gap-2">
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://… link diretto .jpg / .png"
              className="h-11"
            />
            <Button
              type="button"
              variant="secondary"
              disabled={busy || !url.trim()}
              onClick={() => void pick(url.trim())}
            >
              Usa link
            </Button>
          </div>

          {loading ? (
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="app-skeleton aspect-video rounded-xl" />
              ))}
            </div>
          ) : results.length > 0 ? (
            <ul className="mt-5 grid max-h-[40vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {results.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void pick(r.url)}
                    className="group overflow-hidden rounded-xl ring-1 ring-white/10 transition hover:ring-white/30"
                    title={r.title}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={r.thumb || r.url}
                      alt=""
                      className="aspect-video w-full object-cover transition group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}

      {error && (
        <p className="mt-3 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}

      <div className="mt-5 flex justify-end">
        <Button type="button" variant="ghost" onClick={onClose}>
          Chiudi
        </Button>
      </div>
    </DialogSurface>
  );
}
