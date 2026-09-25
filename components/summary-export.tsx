"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  Copy,
  FileDown,
  FileText,
  Loader2,
  Presentation,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Format = "pdf" | "docx" | "pptx";

const FORMATS: {
  id: Format;
  label: string;
  hint: string;
  icon: typeof FileText;
}[] = [
  {
    id: "pdf",
    label: "PDF",
    hint: "Documento pronto da stampare",
    icon: FileText,
  },
  {
    id: "docx",
    label: "Word",
    hint: "Modificabile in Microsoft Word",
    icon: FileText,
  },
  {
    id: "pptx",
    label: "PowerPoint",
    hint: "Slide scure stile Apprendimy",
    icon: Presentation,
  },
];

export function SummaryExportBar({
  lessonId,
  markdown,
  title,
}: {
  lessonId: string;
  markdown: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<Format | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);

  async function copyText() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("Copia non riuscita");
    }
  }

  async function exportFormat(format: Format) {
    setBusy(format);
    setError(null);
    setOpen(false);
    try {
      const res = await fetch(`/api/lessons/${lessonId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Esportazione fallita");
      }
      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") || "";
      const match = cd.match(/filename="([^"]+)"/);
      const filename =
        match?.[1] ||
        `${title.slice(0, 40).replace(/\s+/g, "-") || "riassunto"}.${format === "docx" ? "docx" : format === "pptx" ? "pptx" : "pdf"}`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Esportazione fallita");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      ref={rootRef}
      className="mb-5 flex flex-wrap items-center gap-2 border-b border-white/[0.05] pb-4"
    >
      <div className="relative">
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-3.5 text-[12.5px] font-medium text-zinc-200 transition hover:border-white/18 hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
          )}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
          ) : (
            <FileDown className="h-3.5 w-3.5 text-accent" />
          )}
          {busy ? "Esporto…" : "Esporta"}
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 text-zinc-500 transition",
              open && "rotate-180"
            )}
          />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="absolute left-0 top-[calc(100%+6px)] z-30 w-[17.5rem] overflow-hidden rounded-2xl border border-white/10 bg-[#141414] py-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.55)]"
            >
              <p className="px-3.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                Formato
              </p>
              {FORMATS.map((f) => {
                const Icon = f.icon;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => void exportFormat(f.id)}
                    className="flex w-full items-start gap-3 px-3.5 py-2.5 text-left transition hover:bg-white/[0.05]"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-zinc-300">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold text-white">
                        {f.label}
                      </span>
                      <span className="block text-[11px] text-zinc-500">
                        {f.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
              <p className="mx-3.5 mt-1 border-t border-white/[0.06] px-0.5 pb-1 pt-2.5 text-[10.5px] leading-relaxed text-zinc-600">
                Immagini inserite solo se indispensabili al concetto — zero
                filler.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <button
        type="button"
        onClick={() => void copyText()}
        className="inline-flex h-9 items-center gap-2 rounded-full border border-white/[0.08] px-3.5 text-[12.5px] font-medium text-zinc-400 transition hover:border-white/15 hover:bg-white/[0.04] hover:text-white"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2.5} />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
        {copied ? "Copiato" : "Copia testo"}
      </button>

      {error && (
        <p className="w-full text-[11px] text-red-300 sm:ml-1 sm:w-auto">
          {error}
        </p>
      )}
    </div>
  );
}
