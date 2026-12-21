export type SearchHit = {
  title: string;
  url: string;
  snippet: string;
  source: "web" | "youtube";
  youtubeId?: string;
  durationSeconds?: number;
  score?: number;
  languageHint?: "it" | "en" | "unknown";
  defaultAudioLanguage?: string;
  channelTitle?: string;
  topicRelevance?: number;
  playlistId?: string;
  playlistPosition?: number;
};

export type PlaylistEpisode = {
  youtubeId: string;
  title: string;
  url: string;
  position: number;
  durationSeconds?: number;
  languageHint?: "it" | "en" | "unknown";
  defaultAudioLanguage?: string;
  channelTitle?: string;
};

export type PlaylistHit = {
  playlistId: string;
  title: string;
  url: string;
  snippet: string;
  channelTitle?: string;
  itemCount?: number;
  score?: number;
  languageHint?: "it" | "en" | "unknown";
  topicRelevance?: number;
  episodes: PlaylistEpisode[];
};

/** Language of the learning material. */
export type StudyLanguage = "it" | "en" | "mix";

export type ResearchBundle = {
  topic: string;
  topicCore: string;
  topicTokens: string[];
  language: StudyLanguage;
  strategy: "playlist" | "videos" | "mixed" | "web_only";
  playlists: PlaylistHit[];
  videos: SearchHit[];
  web: SearchHit[];
};

/** Language of the text written by the planner: titles, summaries, prompts. */
export type PlanLocale = "it" | "en";

export type PlanVariant = "quick" | "balanced" | "deep";

export type StudyLevel = "beginner" | "intermediate" | "advanced";

export type PlanLesson = {
  type: "video" | "doc" | "quiz";
  title: string;
  /** Channel or site name. */
  author?: string;
  /** Missing when the search found no video for this lesson. */
  youtubeId?: string;
  sourceUrl?: string;
  durationSeconds?: number;
  description?: string;
  /** Why the lesson is part of the plan. */
  why?: string;
};

export type PlanModule = {
  title: string;
  description: string;
  estimatedHours?: number;
};

export type StudyPlan = {
  variant: PlanVariant;
  title: string;
  summary: string;
  estimatedHours: number;
  modules: PlanModule[];
  lessons: PlanLesson[];
};
