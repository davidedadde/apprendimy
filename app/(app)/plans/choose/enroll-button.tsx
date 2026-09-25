"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function EnrollButton({
  planId,
  sessionId,
}: {
  planId: string;
  sessionId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function enroll() {
    setLoading(true);
    try {
      const res = await fetch("/api/plans/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, sessionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Iscrizione fallita");
      router.push(`/study/${data.enrollmentId}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore");
      setLoading(false);
    }
  }

  return (
    <Button className="w-full" size="lg" onClick={enroll} disabled={loading}>
      {loading ? "Preparazione…" : "Inizia"}
    </Button>
  );
}
