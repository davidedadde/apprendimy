export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          preferences: Record<string, unknown>;
          encrypted_api_keys: Record<string, string>;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & {
          id: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
      };
      study_sessions: {
        Row: {
          id: string;
          user_id: string;
          prompt: string;
          intake: IntakeMessage[];
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          prompt: string;
          intake?: IntakeMessage[];
          status?: string;
        };
        Update: Partial<Database["public"]["Tables"]["study_sessions"]["Row"]>;
      };
      plan_candidates: {
        Row: {
          id: string;
          session_id: string;
          user_id: string;
          variant: "veloce" | "bilanciato" | "approfondito";
          title: string;
          summary: string;
          estimated_hours: number | null;
          modules: PlanModule[];
          lessons_draft: LessonDraft[];
          sort_order: number;
          created_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["plan_candidates"]["Row"],
          "id" | "created_at"
        > & { id?: string };
        Update: Partial<Database["public"]["Tables"]["plan_candidates"]["Row"]>;
      };
      enrollments: {
        Row: {
          id: string;
          user_id: string;
          session_id: string;
          plan_candidate_id: string;
          title: string;
          summary: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          session_id: string;
          plan_candidate_id: string;
          title: string;
          summary?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["enrollments"]["Row"]>;
      };
      lessons: {
        Row: {
          id: string;
          enrollment_id: string;
          user_id: string;
          sort_order: number;
          title: string;
          type: "video" | "doc" | "quiz";
          youtube_id: string | null;
          source_url: string | null;
          duration_seconds: number | null;
          description: string | null;
          created_at: string;
        };
        Insert: {
          enrollment_id: string;
          user_id: string;
          sort_order?: number;
          title: string;
          type: "video" | "doc" | "quiz";
          youtube_id?: string | null;
          source_url?: string | null;
          duration_seconds?: number | null;
          description?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["lessons"]["Row"]>;
      };
      lesson_artifacts: {
        Row: {
          id: string;
          lesson_id: string;
          user_id: string;
          transcript: TranscriptCue[] | null;
          summary_md: string | null;
          status: "pending" | "processing" | "ready" | "failed";
          error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          lesson_id: string;
          user_id: string;
          transcript?: TranscriptCue[] | null;
          summary_md?: string | null;
          status?: "pending" | "processing" | "ready" | "failed";
          error?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["lesson_artifacts"]["Row"]>;
      };
      progress: {
        Row: {
          id: string;
          user_id: string;
          lesson_id: string;
          completed: boolean;
          video_percent: number;
          last_position_seconds: number;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          lesson_id: string;
          completed?: boolean;
          video_percent?: number;
          last_position_seconds?: number;
        };
        Update: Partial<Database["public"]["Tables"]["progress"]["Row"]>;
      };
      cards: {
        Row: {
          id: string;
          lesson_id: string;
          user_id: string;
          front: string;
          back: string;
          created_at: string;
        };
        Insert: {
          lesson_id: string;
          user_id: string;
          front: string;
          back: string;
        };
        Update: Partial<Database["public"]["Tables"]["cards"]["Row"]>;
      };
      quizzes: {
        Row: {
          id: string;
          lesson_id: string;
          user_id: string;
          questions: QuizQuestion[];
          created_at: string;
        };
        Insert: {
          lesson_id: string;
          user_id: string;
          questions: QuizQuestion[];
        };
        Update: Partial<Database["public"]["Tables"]["quizzes"]["Row"]>;
      };
      quiz_attempts: {
        Row: {
          id: string;
          quiz_id: string;
          user_id: string;
          answers: unknown[];
          score: number;
          created_at: string;
        };
        Insert: {
          quiz_id: string;
          user_id: string;
          answers: unknown[];
          score: number;
        };
        Update: Partial<Database["public"]["Tables"]["quiz_attempts"]["Row"]>;
      };
      tutor_threads: {
        Row: {
          id: string;
          user_id: string;
          enrollment_id: string | null;
          lesson_id: string | null;
          title: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          enrollment_id?: string | null;
          lesson_id?: string | null;
          title?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["tutor_threads"]["Row"]>;
      };
      tutor_messages: {
        Row: {
          id: string;
          thread_id: string;
          user_id: string;
          role: "user" | "assistant" | "system";
          content: string;
          created_at: string;
        };
        Insert: {
          thread_id: string;
          user_id: string;
          role: "user" | "assistant" | "system";
          content: string;
        };
        Update: Partial<Database["public"]["Tables"]["tutor_messages"]["Row"]>;
      };
    };
  };
};

export type IntakeMessage = {
  role: "user" | "assistant";
  content: string;
};

export type PlanModule = {
  title: string;
  description: string;
  estimated_hours?: number;
};

export type LessonDraft = {
  title: string;
  type: "video" | "doc" | "quiz";
  author?: string;
  youtube_id?: string;
  source_url?: string;
  duration_seconds?: number;
  description?: string;
  why?: string;
};

export type TranscriptCue = {
  start: number;
  duration: number;
  text: string;
};

export type QuizQuestion = {
  id: string;
  type: "mcq" | "tf";
  prompt: string;
  options?: string[];
  answer: string | boolean;
  explanation?: string;
};
