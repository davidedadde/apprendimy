import { Suspense } from "react";
import { TutorClient } from "./tutor-client";

export default function TutorPage() {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Caricamento…</p>}>
      <TutorClient />
    </Suspense>
  );
}
