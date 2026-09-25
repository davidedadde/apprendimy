"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  parseTutorIdsFromPath,
  type TutorPageSurface,
} from "@/lib/tutor-study-context";
import {
  resolveTutorPageSnapshot,
  type TutorAppSurface,
} from "@/lib/tutor-page-context";

export type TutorUiContext = {
  enrollmentId: string | null;
  lessonId: string | null;
  /** Study surface when on course/lesson; otherwise app surface. */
  surface: TutorAppSurface | TutorPageSurface;
  courseTitle: string | null;
  lessonTitle: string | null;
  label: string;
  lessonIndex: number | null;
  lessonCount: number | null;
  pageTitle: string;
  pathname: string;
  tab: string | null;
  suggestions: string[];
  helpTopic: string;
};

/**
 * Resolves course/lesson + current app page context.
 * Used by TutorDock + full tutor page so the AI knows where you are.
 */
export function useTutorPageContext(overrides?: {
  enrollmentId?: string | null;
  lessonId?: string | null;
}) {
  const pathname = usePathname() || "";
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();

  const pageSnap = useMemo(
    () => resolveTutorPageSnapshot(pathname, searchParams),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- searchKey tracks params
    [pathname, searchKey]
  );

  const fromPath = useMemo(() => parseTutorIdsFromPath(pathname), [pathname]);

  const enrollmentId = overrides?.enrollmentId ?? fromPath.enrollmentId;
  const lessonId = overrides?.lessonId ?? fromPath.lessonId;

  const studySurface: TutorPageSurface =
    fromPath.surface !== "none"
      ? fromPath.surface
      : lessonId
        ? "watch"
        : enrollmentId
          ? "study"
          : "none";

  const surface: TutorAppSurface | TutorPageSurface =
    studySurface !== "none" ? studySurface : pageSnap.surface;

  const [study, setStudy] = useState({
    courseTitle: null as string | null,
    lessonTitle: null as string | null,
    label: "" as string,
    lessonIndex: null as number | null,
    lessonCount: null as number | null,
  });

  useEffect(() => {
    let cancelled = false;
    if (!enrollmentId && !lessonId) {
      setStudy({
        courseTitle: null,
        lessonTitle: null,
        label: "",
        lessonIndex: null,
        lessonCount: null,
      });
      return;
    }

    const qs = new URLSearchParams();
    if (enrollmentId) qs.set("enrollment", enrollmentId);
    if (lessonId) qs.set("lesson", lessonId);
    if (studySurface !== "none") qs.set("surface", studySurface);

    void (async () => {
      try {
        const res = await fetch(`/api/tutor/context?${qs.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setStudy({
          courseTitle: data.courseTitle || null,
          lessonTitle: data.lessonTitle || null,
          label: data.label || "",
          lessonIndex: data.lessonIndex ?? null,
          lessonCount: data.lessonCount ?? null,
        });
      } catch {
        /* best-effort */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enrollmentId, lessonId, studySurface]);

  const label =
    study.label ||
    pageSnap.label ||
    [study.courseTitle, study.lessonTitle].filter(Boolean).join(" · ") ||
    pageSnap.title;

  const suggestions =
    studySurface !== "none" && study.label
      ? [
          "Spiegami questo concetto",
          "Fammi un esempio semplice",
          "Quiz lampo su questa lezione",
          "Trova un video gratis su YouTube",
        ]
      : pageSnap.suggestions;

  return {
    enrollmentId,
    lessonId,
    surface,
    courseTitle: study.courseTitle,
    lessonTitle: study.lessonTitle,
    label,
    lessonIndex: study.lessonIndex,
    lessonCount: study.lessonCount,
    pageTitle: pageSnap.title,
    pathname: pageSnap.pathname,
    tab: pageSnap.tab,
    suggestions,
    helpTopic: pageSnap.helpTopic,
  } satisfies TutorUiContext;
}

export type OpenTutorDetail = {
  enrollmentId?: string | null;
  lessonId?: string | null;
  input?: string | null;
};

export function openTutor(detail?: OpenTutorDetail) {
  window.dispatchEvent(
    new CustomEvent<OpenTutorDetail>("apprendimy:open-tutor", {
      detail: detail || {},
    })
  );
}
