import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  courseShares,
  enrollments,
  lessonArtifacts,
  lessons,
} from "@/lib/db/schema";

export type TutorPageSurface = "study" | "watch" | "practice" | "none";

export type TutorPageIds = {
  enrollmentId: string | null;
  lessonId: string | null;
  surface: TutorPageSurface;
};

export type TutorStudyContext = {
  surface: TutorPageSurface;
  enrollmentId: string | null;
  lessonId: string | null;
  courseTitle: string | null;
  courseSummary: string | null;
  lessonTitle: string | null;
  lessonDescription: string | null;
  lessonIndex: number | null;
  lessonCount: number | null;
  lessonSummary: string | null;
  syllabus: { title: string; type: string }[];
  label: string;
};

export function parseTutorIdsFromPath(pathname: string): TutorPageIds {
  const study = pathname.match(/^\/study\/([^/?#]+)/);
  if (study?.[1]) {
    return {
      enrollmentId: study[1],
      lessonId: null,
      surface: "study",
    };
  }
  const watch = pathname.match(/^\/watch\/([^/?#]+)/);
  if (watch?.[1]) {
    return {
      enrollmentId: null,
      lessonId: watch[1],
      surface: "watch",
    };
  }
  const practice = pathname.match(/^\/practice\/([^/?#]+)/);
  if (practice?.[1]) {
    return {
      enrollmentId: null,
      lessonId: practice[1],
      surface: "practice",
    };
  }
  return { enrollmentId: null, lessonId: null, surface: "none" };
}

function emptyContext(
  partial: Partial<TutorStudyContext> & Pick<TutorStudyContext, "surface">
): TutorStudyContext {
  return {
    surface: partial.surface,
    enrollmentId: partial.enrollmentId ?? null,
    lessonId: partial.lessonId ?? null,
    courseTitle: null,
    courseSummary: null,
    lessonTitle: null,
    lessonDescription: null,
    lessonIndex: null,
    lessonCount: null,
    lessonSummary: null,
    syllabus: [],
    label: "",
  };
}

async function canAccessEnrollment(userId: string, enrollmentId: string) {
  const [course] = await db
    .select({
      id: enrollments.id,
      userId: enrollments.userId,
      visibility: enrollments.visibility,
    })
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);
  if (!course) return false;
  if (course.userId === userId) return true;
  if (course.visibility === "public") return true;
  const [share] = await db
    .select({ id: courseShares.id })
    .from(courseShares)
    .where(
      and(
        eq(courseShares.enrollmentId, enrollmentId),
        eq(courseShares.sharedWithUserId, userId)
      )
    )
    .limit(1);
  return Boolean(share);
}

/** Load rich course/lesson context for the tutor system prompt + UI chip. */
export async function loadTutorStudyContext(
  userId: string,
  ids: {
    enrollmentId?: string | null;
    lessonId?: string | null;
    surface?: TutorPageSurface;
  }
): Promise<TutorStudyContext> {
  let enrollmentId = ids.enrollmentId || null;
  const lessonId = ids.lessonId || null;
  const surface = ids.surface || (lessonId ? "watch" : enrollmentId ? "study" : "none");

  if (!enrollmentId && !lessonId) {
    return emptyContext({ surface: "none" });
  }

  if (lessonId && !enrollmentId) {
    const [lesson] = await db
      .select({
        id: lessons.id,
        enrollmentId: lessons.enrollmentId,
      })
      .from(lessons)
      .where(eq(lessons.id, lessonId))
      .limit(1);
    if (!lesson) return emptyContext({ surface, lessonId });
    enrollmentId = lesson.enrollmentId;
  }

  if (!enrollmentId || !(await canAccessEnrollment(userId, enrollmentId))) {
    return emptyContext({ surface, enrollmentId, lessonId });
  }

  const [course] = await db
    .select({
      id: enrollments.id,
      title: enrollments.title,
      summary: enrollments.summary,
    })
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);

  if (!course) return emptyContext({ surface, enrollmentId, lessonId });

  const lessonRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      type: lessons.type,
      description: lessons.description,
      sortOrder: lessons.sortOrder,
    })
    .from(lessons)
    .where(eq(lessons.enrollmentId, enrollmentId))
    .orderBy(asc(lessons.sortOrder));

  const currentIdx = lessonId
    ? lessonRows.findIndex((l) => l.id === lessonId)
    : -1;
  const current = currentIdx >= 0 ? lessonRows[currentIdx] : null;

  let lessonSummary: string | null = null;
  if (current) {
    const [artifact] = await db
      .select({ summaryMd: lessonArtifacts.summaryMd })
      .from(lessonArtifacts)
      .where(eq(lessonArtifacts.lessonId, current.id))
      .limit(1);
    lessonSummary = artifact?.summaryMd || null;
  }

  const syllabus = lessonRows.slice(0, 14).map((l) => ({
    title: l.title,
    type: l.type,
  }));

  const labelParts: string[] = [];
  if (course.title) labelParts.push(course.title);
  if (current?.title) labelParts.push(current.title);

  return {
    surface,
    enrollmentId: course.id,
    lessonId: current?.id || null,
    courseTitle: course.title,
    courseSummary: course.summary,
    lessonTitle: current?.title || null,
    lessonDescription: current?.description || null,
    lessonIndex: current ? currentIdx + 1 : null,
    lessonCount: lessonRows.length || null,
    lessonSummary,
    syllabus,
    label: labelParts.join(" · "),
  };
}

/** Compact system-prompt block the model must treat as known context. */
export function formatTutorStudyContextPrompt(ctx: TutorStudyContext): string {
  if (!ctx.courseTitle && !ctx.lessonTitle) return "";

  const lines: string[] = [
    "",
    "CONTESTO DI STUDIO (già noto — NON chiedere all'utente di ripetere corso/lezione):",
  ];

  if (ctx.courseTitle) {
    lines.push(`- Corso: ${ctx.courseTitle}`);
  }
  if (ctx.courseSummary) {
    lines.push(`- Panoramica corso: ${ctx.courseSummary.slice(0, 500)}`);
  }
  if (ctx.lessonTitle) {
    const pos =
      ctx.lessonIndex && ctx.lessonCount
        ? ` (${ctx.lessonIndex}/${ctx.lessonCount})`
        : "";
    lines.push(`- Lezione corrente${pos}: ${ctx.lessonTitle}`);
  }
  if (ctx.lessonDescription) {
    lines.push(`- Descrizione lezione: ${ctx.lessonDescription.slice(0, 400)}`);
  }
  if (ctx.lessonSummary) {
    lines.push(
      `- Riassunto disponibile della lezione:\n${ctx.lessonSummary.slice(0, 3500)}`
    );
  }
  if (ctx.syllabus.length) {
    lines.push(
      `- Syllabus del corso: ${ctx.syllabus
        .map((s, i) => `${i + 1}. ${s.title}`)
        .join(" | ")}`
    );
  }

  lines.push(
    "- L'utente è su questa pagina in Apprendimy. Se dice «questo», «qui», «spiegami», «non capisco» si riferisce a QUESTA lezione/corso.",
    "- Rispondi subito sul contenuto, senza chiedere «di che corso stai parlando?»."
  );

  return lines.join("\n");
}
