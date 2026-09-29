import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { planCandidates } from "@/lib/db/schema";
import { cleanCourseTitle } from "@/lib/titles";
import type { LessonDraft } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EnrollButton } from "./enroll-button";

function teachersFromLessons(lessons: LessonDraft[] | null | undefined) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of lessons || []) {
    const a = (l.author || "").trim();
    if (!a || a === "Apprendimy" || a === "Da assegnare") continue;
    const key = a.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
    if (out.length >= 4) break;
  }
  return out;
}

export default async function ChoosePlansPage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const { session } = await searchParams;
  if (!session) redirect("/onboarding");

  const user = await requireUser();
  if (!user) redirect("/login");

  const plans = await db
    .select()
    .from(planCandidates)
    .where(eq(planCandidates.sessionId, session))
    .orderBy(asc(planCandidates.sortOrder));

  const own = plans.filter((p) => p.userId === user.id);

  if (!own.length) {
    return (
      <div className="max-w-lg">
        <h1 className="text-3xl font-black tracking-tight">Nessun piano</h1>
        <p className="mt-3 text-zinc-400">
          Genera di nuovo i piani dall’onboarding.
        </p>
        <Link href="/onboarding" className="mt-6 inline-block">
          <Button size="lg">Torna all’onboarding</Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-accent">
        Curriculum AI
      </p>
      <h1 className="mt-2 max-w-2xl text-3xl font-black tracking-tight md:text-5xl">
        Tre percorsi. Uno è esattamente il tuo ritmo.
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400">
        Differiscono per profondità, ore e insegnanti. Risorse filtrate per
        lingua, gratuità e qualità — niente paywall.
      </p>

      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {own.map((plan, i) => {
          const teachers = teachersFromLessons(
            plan.lessonsDraft as LessonDraft[] | null
          );
          return (
            <div
              key={plan.id}
              className={cn(
                "flex flex-col rounded-[2rem] border p-6 transition hover:border-white/20",
                i === 1
                  ? "border-accent/35 bg-[#0A0A0A] shadow-[0_0_60px_rgba(200,240,106,0.06)]"
                  : "border-white/10 bg-[#0A0A0A]/80"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
                  {plan.variant}
                </p>
                {i === 1 && (
                  <span className="rounded-full bg-accent/15 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-accent">
                    Consigliato
                  </span>
                )}
              </div>
              <h2 className="mt-3 text-xl font-black tracking-tight">
                {cleanCourseTitle(plan.title, plan.variant)}
              </h2>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-zinc-400">
                {plan.summary}
              </p>
              <div className="mt-5 rounded-2xl border border-white/5 bg-white/[0.02] px-3.5 py-3">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-zinc-500">
                  Insegnanti
                </p>
                {teachers.length ? (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {teachers.map((t) => (
                      <li
                        key={t}
                        className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-zinc-200"
                      >
                        {t}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-xs text-zinc-500">
                    Canali da assegnare in base alle risorse trovate
                  </p>
                )}
              </div>
              <p className="mt-6 font-mono text-xs tabular-nums text-zinc-400">
                ~{plan.estimatedHours ?? "—"} ore ·{" "}
                {Array.isArray(plan.lessonsDraft) ? plan.lessonsDraft.length : 0}{" "}
                lezioni
              </p>
              <ul className="mt-4 space-y-2.5">
                {(plan.modules || []).slice(0, 3).map((m) => (
                  <li
                    key={m.title}
                    className="text-sm text-zinc-200 before:mr-2 before:text-accent before:content-['·']"
                  >
                    {m.title}
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <EnrollButton planId={plan.id} sessionId={session} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
