"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CloneCourseButton({
  enrollmentId,
  label = "Aggiungi alla mia library",
}: {
  enrollmentId: string;
  label?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function clone() {
    setBusy(true);
    try {
      const res = await fetch(`/api/courses/${enrollmentId}/clone`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      router.push(`/study/${data.enrollmentId}`);
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Errore");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size="lg"
      variant="secondary"
      disabled={busy}
      onClick={() => void clone()}
    >
      <Copy className="h-4 w-4" />
      {busy ? "Copio…" : label}
    </Button>
  );
}
