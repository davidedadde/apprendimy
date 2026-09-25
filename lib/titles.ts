/** Clean plan titles like "Corso avanzato JavaScript" from messy AI/user prompts. */
export function cleanCourseTitle(
  raw: string,
  variant?: string | null
): string {
  let t = raw
    .replace(/^ciao[,.]?\s*/i, "")
    .replace(/vorrei\s+studiare\s+/i, "")
    .replace(/oggi\s*/i, "")
    .replace(/\s*[—–-]\s*percorso.*/i, "")
    .replace(/\s+/g, " ")
    .trim();

  // If still looks like a chat prompt, extract topic
  const m = t.match(
    /(?:studiare|imparare|corso(?:\s+di)?)\s+(.+)$/i
  );
  if (m?.[1]) t = m[1].trim();

  t = t.replace(/^di\s+/i, "").replace(/[.!?]+$/, "").trim();
  if (!t) t = "Studio";

  // Capitalize topic words lightly
  const topic = t
    .split(" ")
    .map((w) =>
      w.length <= 2 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)
    )
    .join(" ");

  const prefix =
    variant === "veloce"
      ? "Corso rapido"
      : variant === "approfondito"
        ? "Corso avanzato"
        : "Corso";

  if (/^corso\b/i.test(topic)) return topic;
  return `${prefix} ${topic}`;
}

export function guessAuthor(lesson: {
  title?: string;
  type?: string;
  youtube_id?: string | null;
  source_url?: string | null;
  author?: string | null;
}): string {
  if (lesson.author?.trim()) return lesson.author.trim();
  if (lesson.type === "quiz") return "Apprendimy";
  const url = lesson.source_url || "";
  if (/mdn|mozilla/i.test(url) || /mdn/i.test(lesson.title || "")) return "MDN";
  if (/freecodecamp/i.test(url) || /freecodecamp/i.test(lesson.title || ""))
    return "freeCodeCamp";
  if (/w3schools/i.test(url)) return "W3Schools";
  if (/youtube|youtu\.be/i.test(url) || lesson.youtube_id)
    return "YouTube";
  if (url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      /* ignore */
    }
  }
  return "Risorsa gratuita";
}
