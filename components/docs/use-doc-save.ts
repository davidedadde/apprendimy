"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { StudyDocContent } from "@/lib/db/schema";

type Snapshot = { content: StudyDocContent; title: string };

/** Serialize writes so an older response cannot overwrite a newer draft. */
export function useDocSave(docId: string) {
  const [state, setState] = useState<"saved" | "saving" | "error">("saved");
  const pending = useRef<Snapshot | null>(null);
  const running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    if (running.current) return running.current;
    if (!pending.current) return true;
    const work = async () => {
      while (pending.current) {
        const snapshot = pending.current;
        pending.current = null;
        try {
          const res = await fetch(`/api/docs/${docId}`, {
            method: "PATCH", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(snapshot),
          });
          if (!res.ok) throw new Error("Save failed");
        } catch {
          pending.current ??= snapshot;
          if (mounted.current) setState("error");
          return false;
        }
      }
      if (mounted.current) setState("saved");
      return true;
    };
    running.current = work();
    try { return await running.current; } finally { running.current = null; }
  }, [docId]);

  const schedule = useCallback((content: StudyDocContent, title: string) => {
    pending.current = { content, title };
    setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 700);
  }, [flush]);

  useEffect(() => {
    mounted.current = true;
    const warn = (event: BeforeUnloadEvent) => {
      if (pending.current || running.current) { event.preventDefault(); event.returnValue = ""; }
    };
    const hidden = () => { if (document.visibilityState === "hidden") void flush(); };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
      void flush();
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [flush]);
  return { state, schedule, flush };
}
