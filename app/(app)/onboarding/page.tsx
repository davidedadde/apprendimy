"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { PathWizard } from "@/components/path-wizard";

function OnboardingContent() {
  const searchParams = useSearchParams();
  const initial =
    searchParams.get("topic")?.trim() ||
    searchParams.get("q")?.trim() ||
    "";

  return (
    <PathWizard
      open
      variant="page"
      initialTopic={initial}
      startAt={initial ? "topic" : "pick"}
    />
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[50vh] max-w-lg items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-zinc-500" />
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
