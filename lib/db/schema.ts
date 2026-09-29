import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  IntakeMessage,
  LessonDraft,
  PlanModule,
  QuizQuestion,
  TranscriptCue,
} from "@/lib/types";
import type { ArtifactProgress } from "@/lib/media/artifact-progress";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name"),
  /** user | superadmin */
  role: text("role").notNull().default("user"),
  bannedAt: timestamp("banned_at", { withTimezone: true }),
  banReason: text("ban_reason"),
  preferences: jsonb("preferences")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  encryptedApiKeys: jsonb("encrypted_api_keys")
    .$type<Record<string, string>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const studySessions = pgTable("study_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  prompt: text("prompt").notNull(),
  intake: jsonb("intake").$type<IntakeMessage[]>().notNull().default([]),
  status: text("status").notNull().default("intake"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const planCandidates = pgTable("plan_candidates", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => studySessions.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  variant: text("variant").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  estimatedHours: numeric("estimated_hours"),
  modules: jsonb("modules").$type<PlanModule[]>().notNull().default([]),
  lessonsDraft: jsonb("lessons_draft")
    .$type<LessonDraft[]>()
    .notNull()
    .default([]),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const enrollments = pgTable("enrollments", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  sessionId: uuid("session_id").references(() => studySessions.id, {
    onDelete: "set null",
  }),
  planCandidateId: uuid("plan_candidate_id").references(() => planCandidates.id, {
    onDelete: "set null",
  }),
  /** If cloned from a public course, points to the source enrollment */
  clonedFromId: uuid("cloned_from_id"),
  title: text("title").notNull(),
  summary: text("summary"),
  coverUrl: text("cover_url"),
  /** Hex accent for thumbs / progress / badges */
  accentColor: text("accent_color").default("#c8f06a"),
  /** ai = generated path · custom = user-built */
  kind: text("kind").notNull().default("ai"),
  /** private | public */
  visibility: text("visibility").notNull().default("private"),
  shareSlug: text("share_slug").unique(),
  /** Invite code for private link sharing */
  shareCode: text("share_code"),
  /** Denormalized upvote count for explore ranking */
  voteScore: integer("vote_score").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Private course ACL — share with registered users */
export const courseShares = pgTable(
  "course_shares",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    sharedWithUserId: uuid("shared_with_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("course_shares_unique").on(t.enrollmentId, t.sharedWithUserId),
  ]
);

/** Unique visits to a course hub (study page), for creator analytics */
export const courseVisits = pgTable(
  "course_visits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastViewedAt: timestamp("last_viewed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("course_visits_unique").on(t.enrollmentId, t.userId),
  ]
);

/** Public course votes (1 = up) */
export const courseVotes = pgTable(
  "course_votes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    value: integer("value").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("course_votes_unique").on(t.enrollmentId, t.userId)]
);

export const courseChapters = pgTable("course_chapters", {
  id: uuid("id").defaultRandom().primaryKey(),
  enrollmentId: uuid("enrollment_id")
    .notNull()
    .references(() => enrollments.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const lessons = pgTable("lessons", {
  id: uuid("id").defaultRandom().primaryKey(),
  enrollmentId: uuid("enrollment_id")
    .notNull()
    .references(() => enrollments.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  chapterId: uuid("chapter_id").references(() => courseChapters.id, {
    onDelete: "set null",
  }),
  /** Original lesson id when this row was cloned from another course */
  sourceLessonId: uuid("source_lesson_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  title: text("title").notNull(),
  author: text("author"),
  coverUrl: text("cover_url"),
  type: text("type").notNull(),
  youtubeId: text("youtube_id"),
  sourceUrl: text("source_url"),
  durationSeconds: integer("duration_seconds"),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const lessonArtifacts = pgTable("lesson_artifacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  lessonId: uuid("lesson_id")
    .notNull()
    .unique()
    .references(() => lessons.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  transcript: jsonb("transcript").$type<TranscriptCue[] | null>(),
  summaryMd: text("summary_md"),
  status: text("status").notNull().default("pending"),
  error: text("error"),
  /** Live generation progress for the watch UI timeline */
  progress: jsonb("progress").$type<ArtifactProgress | null>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const progress = pgTable(
  "progress",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    completed: boolean("completed").notNull().default(false),
    videoPercent: numeric("video_percent").notNull().default("0"),
    lastPositionSeconds: numeric("last_position_seconds").notNull().default("0"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("progress_user_lesson_idx").on(t.userId, t.lessonId)]
);

export const cards = pgTable("cards", {
  id: uuid("id").defaultRandom().primaryKey(),
  lessonId: uuid("lesson_id")
    .notNull()
    .references(() => lessons.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  front: text("front").notNull(),
  back: text("back").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const quizzes = pgTable("quizzes", {
  id: uuid("id").defaultRandom().primaryKey(),
  lessonId: uuid("lesson_id")
    .notNull()
    .references(() => lessons.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  questions: jsonb("questions").$type<QuizQuestion[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const quizAttempts = pgTable("quiz_attempts", {
  id: uuid("id").defaultRandom().primaryKey(),
  quizId: uuid("quiz_id")
    .notNull()
    .references(() => quizzes.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  answers: jsonb("answers").$type<unknown[]>().notNull().default([]),
  score: numeric("score").notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const tutorThreads = pgTable("tutor_threads", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  enrollmentId: uuid("enrollment_id").references(() => enrollments.id, {
    onDelete: "set null",
  }),
  lessonId: uuid("lesson_id").references(() => lessons.id, {
    onDelete: "set null",
  }),
  title: text("title"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const tutorMessages = pgTable("tutor_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  threadId: uuid("thread_id")
    .notNull()
    .references(() => tutorThreads.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Per-user AI model usage + failover stats */
export const aiModelUsage = pgTable(
  "ai_model_usage",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    modelId: text("model_id").notNull(),
    requests: integer("requests").notNull().default(0),
    successes: integer("successes").notNull().default(0),
    failures: integer("failures").notNull().default(0),
    failovers: integer("failovers").notNull().default(0),
    promptTokens: integer("prompt_tokens").notNull().default(0),
    completionTokens: integer("completion_tokens").notNull().default(0),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    lastErrorAt: timestamp("last_error_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userModelIdx: uniqueIndex("ai_model_usage_user_provider_model_idx").on(
      t.userId,
      t.provider,
      t.modelId
    ),
  })
);

/** Tutor chat file attachments (extracted text for the LLM). */
export const tutorAttachments = pgTable("tutor_attachments", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  byteSize: integer("byte_size").notNull().default(0),
  textContent: text("text_content").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
/** Private study notes taken while watching a lesson (rich HTML). */
export const lessonNotes = pgTable(
  "lesson_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    html: text("html").notNull().default(""),
    plainPreview: text("plain_preview"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("lesson_notes_user_lesson_idx").on(t.userId, t.lessonId)]
);

/** TipTap JSON document body. */
export type StudyDocContent = {
  type: "doc";
  content?: import("@tiptap/core").JSONContent[];
};

/** Personal Docs workspace folders. */
export const studyDocFolders = pgTable("study_doc_folders", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  parentId: uuid("parent_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Standalone study documents (TipTap), optionally linked to a lesson. */
export const studyDocs = pgTable("study_docs", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: uuid("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  folderId: uuid("folder_id").references(() => studyDocFolders.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull().default("Documento senza titolo"),
  content: jsonb("content")
    .$type<StudyDocContent>()
    .notNull()
    .default({ type: "doc", content: [{ type: "paragraph" }] }),
  /** Base64-encoded Yjs update for collab rooms (nullable until first sync). */
  yjsState: text("yjs_state"),
  plainPreview: text("plain_preview"),
  sourceLessonId: uuid("source_lesson_id").references(() => lessons.id, {
    onDelete: "set null",
  }),
  sourceEnrollmentId: uuid("source_enrollment_id").references(
    () => enrollments.id,
    { onDelete: "set null" }
  ),
  shareSlug: text("share_slug").unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Collaborators on a study doc (Apprendimy users only). */
export const studyDocShares = pgTable(
  "study_doc_shares",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    docId: uuid("doc_id")
      .notNull()
      .references(() => studyDocs.id, { onDelete: "cascade" }),
    sharedWithUserId: uuid("shared_with_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** view | edit */
    role: text("role").notNull().default("edit"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("study_doc_shares_unique").on(t.docId, t.sharedWithUserId),
  ]
);
