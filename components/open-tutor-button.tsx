"use client";

import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openTutor } from "@/components/use-tutor-page-context";

export function OpenTutorButton({
  size = "lg",
  variant = "secondary",
  label = "Tutor AI",
  className,
  enrollmentId,
  lessonId,
}: {
  size?: "sm" | "lg" | "md";
  variant?: "secondary" | "ghost" | "primary";
  label?: string;
  className?: string;
  enrollmentId?: string | null;
  lessonId?: string | null;
}) {
  return (
    <Button
      size={size}
      variant={variant}
      className={className}
      onClick={() => {
        openTutor({ enrollmentId, lessonId });
      }}
    >
      <MessageSquare className="h-3.5 w-3.5" />
      {label}
    </Button>
  );
}
