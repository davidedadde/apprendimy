import { cn } from "@/lib/utils";

const SIZE = {
  sm: "text-[22px]",
  md: "text-[28px]",
  lg: "text-[40px]",
} as const;

/** Logo mark: lowercase “a” + lime “.” — nothing else. */
export function LogoMark({
  className,
  size = "md",
}: {
  className?: string;
  size?: keyof typeof SIZE | number;
}) {
  const sizeClass =
    typeof size === "number"
      ? undefined
      : SIZE[size] || SIZE.md;

  return (
    <span
      className={cn(
        "logo-mark inline-flex items-baseline font-bold leading-none tracking-[-0.1em] text-white",
        sizeClass,
        className
      )}
      style={
        typeof size === "number"
          ? { fontSize: size }
          : undefined
      }
      aria-hidden="true"
    >
      a<span className="text-[#c8f06a]">.</span>
    </span>
  );
}

/** Alias used in demos. */
export function LogoWord({
  className,
  size = "md",
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  return <LogoMark className={className} size={size} />;
}
