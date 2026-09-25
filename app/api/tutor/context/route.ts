import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  loadTutorStudyContext,
  type TutorPageSurface,
} from "@/lib/tutor-study-context";

export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const url = new URL(req.url);
  const enrollmentId = url.searchParams.get("enrollment");
  const lessonId = url.searchParams.get("lesson");
  const surface = (url.searchParams.get("surface") || undefined) as
    | TutorPageSurface
    | undefined;

  if (!enrollmentId && !lessonId) {
    return NextResponse.json({
      surface: "none",
      enrollmentId: null,
      lessonId: null,
      courseTitle: null,
      lessonTitle: null,
      label: "",
    });
  }

  const ctx = await loadTutorStudyContext(user.id, {
    enrollmentId,
    lessonId,
    surface,
  });

  return NextResponse.json({
    surface: ctx.surface,
    enrollmentId: ctx.enrollmentId,
    lessonId: ctx.lessonId,
    courseTitle: ctx.courseTitle,
    courseSummary: ctx.courseSummary,
    lessonTitle: ctx.lessonTitle,
    lessonDescription: ctx.lessonDescription,
    lessonIndex: ctx.lessonIndex,
    lessonCount: ctx.lessonCount,
    label: ctx.label,
    syllabusPreview: ctx.syllabus.slice(0, 6).map((s) => s.title),
  });
}
