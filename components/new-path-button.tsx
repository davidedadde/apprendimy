"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NewPathButton({
  size = "lg",
  label = "Nuovo percorso",
  className,
}: {
  size?: "lg" | "xl" | "md" | "sm";
  label?: string;
  className?: string;
}) {
  return (
    <Button
      size={size}
      className={className}
      onClick={() => {
        window.dispatchEvent(new Event("apprendimy:new-path"));
      }}
    >
      <Plus className="h-4 w-4" strokeWidth={2.5} />
      {label}
    </Button>
  );
}
