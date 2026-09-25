"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  Download,
  ExternalLink,
  Loader2,
  MessageSquare,
  BookOpen,
} from "lucide-react";
import { openTutor } from "@/components/use-tutor-page-context";
import {
  DISPENSA_KIND_LABEL,
  type DispensaItem,
} from "@/lib/dispensa";
import { DispensaKindBadge } from "../dispensa-client";

export function DispensaDetailClient({
  item,
  categoryLabel,
}: {
  item: DispensaItem;
  categoryLabel: string;
}) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function downloadPdf() {
    setDownloading(true);
    setError(null);
    try {
      if (!item.pdfUrl) {
        window.open(item.sourceUrl, "_blank", "noopener,noreferrer");
        return;
      }
      const res = await fetch(`/api/dispensa/${item.slug}/pdf`);
      if (res.redirected || res.url !== window.location.href) {
        // follow if API redirected to source
      }
      if (!res.ok && res.status !== 302) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Download non riuscito");
      }
      const ctype = res.headers.get("content-type") || "";
      if (!ctype.includes("pdf")) {
        window.open(item.sourceUrl, "_blank", "noopener,noreferrer");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${item.slug}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download non riuscito");
    } finally {
      setDownloading(false);
    }
  }

  function askTutor() {
    openTutor({
      input: `Sto studiando «${item.title}» di ${item.sourceOrg} (${item.subject}). Aiutami a ripassare i concetti chiave senza inventare fatti non presenti nella fonte.`,
    });
  }

  return (
    <>
      <header className="dispensa-detail-hero">
        <div>
          <div className="dispensa-detail-tags">
            <DispensaKindBadge kind={item.kind} />
            <span>{categoryLabel}</span>
            <span>{item.level}</span>
          </div>
          <h1>{item.title}</h1>
          <p>{item.summary}</p>
          <p className="dispensa-source-line">
            Fonte: <strong>{item.sourceOrg}</strong>
            {" · "}
            {item.license}
          </p>
          <ul className="dispensa-detail-stats">
            <li>
              <strong>{item.pages || "—"}</strong>
              <span>pagine</span>
            </li>
            <li>
              <strong>{item.subject}</strong>
              <span>materia</span>
            </li>
            <li>
              <strong>{item.tags.length}</strong>
              <span>tag</span>
            </li>
          </ul>
          <div className="dispensa-detail-actions">
            <button
              type="button"
              className="dispensa-btn-primary"
              disabled={downloading}
              onClick={() => void downloadPdf()}
            >
              {downloading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Download size={16} />
              )}
              {item.pdfUrl ? "Scarica PDF originale" : "Apri fonte ufficiale"}
            </button>
            <a
              className="dispensa-btn-ghost"
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={16} />
              Vai alla fonte
            </a>
            <button
              type="button"
              className="dispensa-btn-ghost"
              onClick={askTutor}
            >
              <MessageSquare size={16} />
              Studia con il tutor
            </button>
          </div>
          {error && (
            <p className="app-status app-status-error mt-4" role="alert">
              {error}
            </p>
          )}
        </div>
        <aside className="dispensa-detail-aside">
          <BookOpen size={22} />
          <p>
            Materiale pubblico recuperato dal web. Non inventiamo dispense: apri
            sempre la fonte ufficiale per il testo completo e aggiornato.
          </p>
          <div className="dispensa-tag-list">
            {item.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </aside>
      </header>

      <article className="dispensa-detail-body prose-apprendimy">
        <ReactMarkdown>{item.content}</ReactMarkdown>
      </article>
    </>
  );
}
