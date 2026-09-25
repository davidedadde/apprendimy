export type UserPreferences = {
  /** UI language */
  locale: "it" | "en";
  /** Preferred content language for new paths */
  contentLanguage: "it" | "en" | "mix";
  /** Weekly study goal in hours */
  weeklyGoalHours: number;
  /** Default intensity for new AI paths */
  defaultPathDepth: "light" | "balanced" | "deep";
  /** Default playback rate */
  playerSpeed: number;
  /** Captions on by default in the player */
  captionsDefault: boolean;
  /** Auto-advance to the next lesson when one ends */
  autoplayNextLesson: boolean;
  /** Open the notes panel by default in watch */
  openStudyNotesDefault: boolean;
  /** Prefer less motion in the UI */
  reduceMotion: boolean;
  /** Tutor reply style */
  tutorStyle: "balanced" | "concise" | "socratic";
  /** Study reminder emails (stored preference) */
  notifyStudyReminders: boolean;
  /** Weekly digest */
  notifyWeeklyDigest: boolean;
  /** Product / feature updates */
  notifyProductUpdates: boolean;
  /** Mute notifications evenings */
  quietHours: boolean;
  /** Preferred AI model id (settings only; null = platform default) */
  preferredAiModel: string | null;
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  locale: "it",
  contentLanguage: "it",
  weeklyGoalHours: 5,
  defaultPathDepth: "balanced",
  playerSpeed: 1,
  captionsDefault: true,
  autoplayNextLesson: false,
  openStudyNotesDefault: false,
  reduceMotion: false,
  tutorStyle: "balanced",
  notifyStudyReminders: true,
  notifyWeeklyDigest: false,
  notifyProductUpdates: true,
  quietHours: false,
  preferredAiModel: null,
};

function asBool(v: unknown, fallback: boolean) {
  return typeof v === "boolean" ? v : fallback;
}

export function normalizePreferences(raw: unknown): UserPreferences {
  const r =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const locale = r.locale === "en" ? "en" : "it";
  const contentLanguage =
    r.contentLanguage === "en" || r.contentLanguage === "mix"
      ? r.contentLanguage
      : "it";
  const weeklyGoalHours = Math.min(
    40,
    Math.max(1, Number(r.weeklyGoalHours) || DEFAULT_PREFERENCES.weeklyGoalHours)
  );
  const speed = Number(r.playerSpeed);
  const playerSpeed = [0.75, 1, 1.25, 1.5, 1.75, 2].includes(speed)
    ? speed
    : 1;
  const defaultPathDepth =
    r.defaultPathDepth === "light" || r.defaultPathDepth === "deep"
      ? r.defaultPathDepth
      : "balanced";
  const tutorStyle =
    r.tutorStyle === "concise" || r.tutorStyle === "socratic"
      ? r.tutorStyle
      : "balanced";

  return {
    locale,
    contentLanguage,
    weeklyGoalHours,
    defaultPathDepth,
    playerSpeed,
    captionsDefault: asBool(
      r.captionsDefault,
      DEFAULT_PREFERENCES.captionsDefault
    ),
    autoplayNextLesson: asBool(
      r.autoplayNextLesson,
      DEFAULT_PREFERENCES.autoplayNextLesson
    ),
    openStudyNotesDefault: asBool(
      r.openStudyNotesDefault,
      DEFAULT_PREFERENCES.openStudyNotesDefault
    ),
    reduceMotion: asBool(r.reduceMotion, DEFAULT_PREFERENCES.reduceMotion),
    tutorStyle,
    notifyStudyReminders: asBool(
      r.notifyStudyReminders,
      DEFAULT_PREFERENCES.notifyStudyReminders
    ),
    notifyWeeklyDigest: asBool(
      r.notifyWeeklyDigest,
      DEFAULT_PREFERENCES.notifyWeeklyDigest
    ),
    notifyProductUpdates: asBool(
      r.notifyProductUpdates,
      DEFAULT_PREFERENCES.notifyProductUpdates
    ),
    quietHours: asBool(r.quietHours, DEFAULT_PREFERENCES.quietHours),
    preferredAiModel:
      typeof r.preferredAiModel === "string" && r.preferredAiModel.trim()
        ? r.preferredAiModel.trim().slice(0, 120)
        : null,
  };
}
