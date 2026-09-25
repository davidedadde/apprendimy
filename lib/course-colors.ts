/** Course accent colors — drive progress, thumbs, badges */

export const COURSE_COLORS = [
  { id: "lime", hex: "#c8f06a", label: "Lime" },
  { id: "sky", hex: "#7dd3fc", label: "Sky" },
  { id: "mint", hex: "#6ee7b7", label: "Mint" },
  { id: "amber", hex: "#fbbf24", label: "Ambra" },
  { id: "coral", hex: "#fb7185", label: "Corallo" },
  { id: "violet", hex: "#c4b5fd", label: "Viola" },
  { id: "orange", hex: "#fb923c", label: "Arancio" },
  { id: "white", hex: "#f4f4f5", label: "Chiaro" },
] as const;

export const DEFAULT_COURSE_COLOR = COURSE_COLORS[0].hex;

export function normalizeCourseColor(input?: string | null): string {
  if (!input) return DEFAULT_COURSE_COLOR;
  const hex = input.trim().toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(hex)) return DEFAULT_COURSE_COLOR;
  return hex;
}

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number) {
  const c = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Mix hex toward black/white */
export function mixHex(hex: string, toward: "#000000" | "#ffffff", amount: number) {
  const a = hexToRgb(hex);
  const b = hexToRgb(toward);
  const t = Math.max(0, Math.min(1, amount));
  return rgbToHex(
    a.r + (b.r - a.r) * t,
    a.g + (b.g - a.g) * t,
    a.b + (b.b - a.b) * t
  );
}

/**
 * Palette for lesson thumbs from course accent.
 * Returns [bg, mid, accent] — slightly varied per title seed.
 */
export function courseThumbPalette(accent: string, titleSeed: string) {
  const color = normalizeCourseColor(accent);
  let h = 0;
  for (let i = 0; i < titleSeed.length; i++) {
    h = (h * 31 + titleSeed.charCodeAt(i)) >>> 0;
  }
  const shift = (h % 14) / 100;
  // Richer mid so the course color actually reads on the thumb
  const bg = mixHex(color, "#000000", 0.82 - shift * 0.04);
  const mid = mixHex(color, "#000000", 0.42 - shift * 0.06);
  return [bg, mid, color] as const;
}

export function contrastInk(hex: string): "#000000" | "#ffffff" {
  const { r, g, b } = hexToRgb(normalizeCourseColor(hex));
  // relative luminance
  const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return l > 0.55 ? "#000000" : "#ffffff";
}
