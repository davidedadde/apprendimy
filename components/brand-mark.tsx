import Link from "next/link";
import { LogoMark } from "@/components/logo-mark";
import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  href = "/",
  size = "md",
  showWord = true,
}: {
  className?: string;
  href?: string;
  size?: "sm" | "md" | "lg";
  showWord?: boolean;
}) {
  const text = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-2xl",
  }[size];

  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5", className)}
      aria-label="Apprendimy"
    >
      <LogoMark size={size} />
      {showWord ? (
        <span className={cn("font-black tracking-tight text-white", text)}>
          Apprendimy
        </span>
      ) : (
        <span className="sr-only">Apprendimy</span>
      )}
    </Link>
  );
}
