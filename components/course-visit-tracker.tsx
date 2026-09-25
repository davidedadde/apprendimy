"use client";

import { useEffect } from "react";
import { trackCourseVisit } from "@/components/course-stats";

export function CourseVisitTracker({
  enrollmentId,
  enabled,
}: {
  enrollmentId: string;
  enabled: boolean;
}) {
  useEffect(() => {
    if (!enabled) return;
    trackCourseVisit(enrollmentId);
  }, [enrollmentId, enabled]);
  return null;
}
