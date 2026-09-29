"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function DocsShareJoinPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const slug = params.slug;
    if (!slug) return;
    void (async () => {
      try {
        const res = await fetch(`/api/docs/s/${slug}`, { method: "POST" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Link non valido");
        router.replace(`/docs/${json.docId}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Impossibile aprire il link");
      }
    })();
  }, [params.slug, router]);

  return (
    <div className="app-empty" style={{ minHeight: "50vh" }}>
      {error ? (
        <>
          <p>{error}</p>
          <button type="button" className="docs-btn" onClick={() => router.push("/docs")}>
            Vai a Docs
          </button>
        </>
      ) : (
        <>
          <Loader2 className="auth-spinner" size={28} />
          <p>Apertura documento condiviso…</p>
        </>
      )}
    </div>
  );
}
