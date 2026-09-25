import Link from "next/link";
import { asc, and, eq, inArray } from "drizzle-orm";
import { ChevronLeft, CirclePlay, Globe, Lock } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { CloneCourseButton } from "@/components/clone-course-button";
import { CourseActionsSurface } from "@/components/course-actions-menu";
import { CourseManagePanel } from "@/components/custom-course-editor";
import { CourseStatsButton } from "@/components/course-stats";
import { CourseVisitTracker } from "@/components/course-visit-tracker";
import { OpenTutorButton } from "@/components/open-tutor-button";
import { SyllabusGrid } from "@/components/syllabus-grid";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import {
  DEFAULT_COURSE_COLOR,
  normalizeCourseColor,
} from "@/lib/course-colors";
import { db } from "@/lib/db";
import { courseShares, enrollments, lessons, progress, courseChapters } from "@/lib/db/schema";
import { cleanCourseTitle } from "@/lib/titles";

export default async function StudyHubPage({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = await params;
  const user = await requireUser();
  if (!user) redirect("/login");

  const [enrollment] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.id, planId))
    .limit(1);

  if (!enrollment) notFound();

  const isOwner = enrollment.userId === user.id;
  let isShared = false;
  if (!isOwner) {
    if (enrollment.visibility === "public") {
      isShared = true;
    } else {
      const [share] = await db
        .select({ id: courseShares.id })
        .from(courseShares)
        .where(
          and(
            eq(courseShares.enrollmentId, planId),
            eq(courseShares.sharedWithUserId, user.id)
          )
        )
        .limit(1);
      isShared = Boolean(share);
    }
  }

  if (!isOwner && !isShared) notFound();

  const lessonRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      author: lessons.author,
      coverUrl: lessons.coverUrl,
      description: lessons.description,
      youtubeId: lessons.youtubeId,
      sourceUrl: lessons.sourceUrl,
      durationSeconds: lessons.durationSeconds,
      sortOrder: lessons.sortOrder,
      chapterId: lessons.chapterId,
      enrollmentId: lessons.enrollmentId,
      userId: lessons.userId,
      type: lessons.type,
    })
    .from(lessons)
    .where(eq(lessons.enrollmentId, planId))
    .orderBy(asc(lessons.sortOrder));

  const chapterRows = await db
    .select({
      id: courseChapters.id,
      title: courseChapters.title,
      sortOrder: courseChapters.sortOrder,
    })
    .from(courseChapters)
    .where(eq(courseChapters.enrollmentId, planId))
    .orderBy(asc(courseChapters.sortOrder), asc(courseChapters.createdAt));

  const lessonIds = lessonRows.map((l) => l.id);
  const progressRows =
    lessonIds.length === 0
      ? []
      : await db
          .select({
            lessonId: progress.lessonId,
            completed: progress.completed,
            videoPercent: progress.videoPercent,
          })
          .from(progress)
          .where(
            and(
              eq(progress.userId, user.id),
              inArray(progress.lessonId, lessonIds)
            )
          );

  const progressMap = new Map(progressRows.map((p) => [p.lessonId, p]));

  const completedCount = lessonRows.filter(
    (l) => progressMap.get(l.id)?.completed
  ).length;
  const overall =
    lessonRows.length > 0
      ? Math.round((completedCount / lessonRows.length) * 100)
      : 0;

  const nextLesson =
    lessonRows.find((l) => !progressMap.get(l.id)?.completed) ||
    lessonRows[0] ||
    null;

  const nextHref = nextLesson
    ? nextLesson.type === "quiz"
      ? `/practice/${nextLesson.id}`
      : nextLesson.type === "doc"
        ? nextLesson.sourceUrl || "#"
        : `/watch/${nextLesson.id}`
    : null;

  const isCustom = enrollment.kind === "custom";
  const title = isCustom
    ? enrollment.title
    : cleanCourseTitle(enrollment.title);

  if (!isCustom && title !== enrollment.title && isOwner) {
    void db
      .update(enrollments)
      .set({ title })
      .where(eq(enrollments.id, enrollment.id));
  }

  const accent = normalizeCourseColor(
    enrollment.accentColor || DEFAULT_COURSE_COLOR
  );

  return (
    <div className="course-studio app-enter">
      <CourseVisitTracker
        enrollmentId={enrollment.id}
        enabled={!isOwner && isShared}
      />
      <Link href="/dashboard" className="course-back"><ChevronLeft size={15} />Il tuo studio</Link>
      <CourseActionsSurface
        enrollmentId={enrollment.id}
        title={title}
        className="course-hero"
        enabled={isOwner}
        triggerClassName="bg-black/50"
      >
        {enrollment.coverUrl ? (
          <div className="course-hero-cover">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={enrollment.coverUrl}
              alt=""
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0c0c0c] via-[#0c0c0c]/55 to-transparent" />
            <div
              className="pointer-events-none absolute inset-0 opacity-30 mix-blend-soft-light"
              style={{
                background: `linear-gradient(135deg, ${accent}55 0%, transparent 55%)`,
              }}
            />
          </div>
        ) : (
          <div
            className="relative h-24 w-full sm:h-28"
            style={{
              background: `linear-gradient(135deg, ${accent}22 0%, transparent 60%), linear-gradient(180deg, #161616 0%, #0c0c0c 100%)`,
            }}
          />
        )}

        <div className="course-hero-content">
          <div className="min-w-0">
            {isCustom && (
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                {enrollment.visibility === "public" ? (
                  <>
                    <Globe className="h-3 w-3" /> Pubblico
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" /> Privato
                  </>
                )}
              </span>
            )}
            <h1 className="course-title">
              {title}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {nextHref && nextLesson && (
                <Link href={nextHref} className={buttonVariants({ size: "lg" })}>
                    <CirclePlay className="h-4 w-4" />
                    {completedCount === lessonRows.length ? "Riguarda il corso" : completedCount > 0 ? "Riprendi lo studio" : "Inizia a studiare"}
                </Link>
              )}
              {isOwner && (
                <>
                  <OpenTutorButton enrollmentId={enrollment.id} />
                  <CourseStatsButton enrollmentId={enrollment.id} />
                </>
              )}
              {!isOwner && enrollment.visibility === "public" && (
                <CloneCourseButton enrollmentId={enrollment.id} />
              )}
            </div>

            {isOwner && (
              <CourseManagePanel
                enrollmentId={enrollment.id}
                kind={enrollment.kind}
                visibility={enrollment.visibility}
                shareSlug={enrollment.shareSlug}
                shareCode={enrollment.shareCode}
                coverUrl={enrollment.coverUrl}
                accentColor={accent}
                title={title}
                summary={enrollment.summary}
                inline
              />
            )}
          </div>

          <div className="course-progress">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                  Progresso
                </p>
                <p className="mt-1 text-3xl font-black tracking-tight tabular-nums sm:text-4xl">
                  {overall}%
                </p>
              </div>
              <p className="pb-1 text-[13px] tabular-nums text-zinc-500">
                {completedCount}/{lessonRows.length} lezioni
              </p>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Completamento corso" aria-valuemin={0} aria-valuemax={100} aria-valuenow={overall}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${overall}%`,
                  background: accent,
                }}
              />
            </div>
          </div>
        </div>
      </CourseActionsSurface>

      <div className="mt-9 flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
            Lezioni
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">
            {lessonRows.length
              ? `${lessonRows.length} ${lessonRows.length === 1 ? "lezione" : "lezioni"}${
                  chapterRows.length
                    ? ` · ${chapterRows.length} ${chapterRows.length === 1 ? "capitolo" : "capitoli"}`
                    : ""
                }`
              : isCustom
                ? "Il tuo percorso prende forma qui"
                : "Nessuna lezione"}
          </h2>
        </div>
      </div>

      <SyllabusGrid
        lessons={lessonRows.map((l) => ({
          id: l.id,
          title: l.title,
          author: l.author,
          type: l.type,
          youtubeId: l.youtubeId,
          sourceUrl: l.sourceUrl,
          coverUrl: l.coverUrl,
          chapterId: l.chapterId,
          durationSeconds: l.durationSeconds,
        }))}
        chapters={chapterRows}
        progressMap={Object.fromEntries(
          [...progressMap.entries()].map(([id, p]) => [
            id,
            {
              completed: Boolean(p.completed),
              videoPercent: Number(p.videoPercent) || 0,
            },
          ])
        )}
        enrollmentId={enrollment.id}
        isOwner={isOwner}
        isCustom={isCustom}
        accentColor={accent}
      />

      {!isOwner && enrollment.visibility === "public" && (
        <p className="mt-6 text-center text-sm text-zinc-500">
          Aggiungi il corso al tuo studio per salvare i progressi.
        </p>
      )}
    </div>
  );
}
