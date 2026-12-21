import { buildPlans, parseDrafts, type DraftPlan } from "./plans.ts";
import { buildSystemPrompt, buildUserPrompt } from "./prompts.ts";
import {
  createResearcher,
  type ResearcherOptions,
  type ResearchRequest,
} from "./research.ts";
import type {
  PlanLocale,
  ResearchBundle,
  SearchHit,
  StudyLanguage,
  StudyLevel,
  StudyPlan,
} from "./types.ts";

export { createResearcher } from "./research.ts";
export type {
  Researcher,
  ResearcherOptions,
  ResearchRequest,
} from "./research.ts";
export type {
  PlanLesson,
  PlanLocale,
  PlanModule,
  PlanVariant,
  PlaylistEpisode,
  PlaylistHit,
  ResearchBundle,
  SearchHit,
  StudyLanguage,
  StudyLevel,
  StudyPlan,
} from "./types.ts";

/** Sends a prompt to any language model and returns its text reply. */
export type GenerateText = (input: {
  system: string;
  prompt: string;
}) => Promise<string>;

export type StudyPlannerOptions = ResearcherOptions & {
  /** Without it, plans are built from the search results alone. */
  generate?: GenerateText;
  /** Language of titles and summaries. Defaults to `en`. */
  locale?: PlanLocale;
};

export type PlanRequest = Omit<ResearchRequest, "language"> & {
  /** Language of the videos and articles. Defaults to `en`. */
  language?: StudyLanguage;
  level?: StudyLevel;
  hoursPerWeek?: number;
  /** Extra context for the model, such as the goal of the learner. */
  notes?: string;
};

export type PlanResult = {
  /** Always three plans: `quick`, `balanced` and `deep`. */
  plans: StudyPlan[];
  research: ResearchBundle;
  /** `search` when the model was missing, failed or returned no valid plan. */
  source: "model" | "search";
};

export type StudyPlanner = {
  createPlans(request: PlanRequest): Promise<PlanResult>;
  searchVideos(query: string, language?: StudyLanguage): Promise<SearchHit[]>;
};

export function createStudyPlanner(
  options: StudyPlannerOptions = {}
): StudyPlanner {
  const { generate, locale = "en", onWarning } = options;
  const researcher = createResearcher(options);

  return {
    async createPlans(request) {
      const research = await researcher.research({
        topic: request.topic,
        language: request.language ?? "en",
        preferredTeacher: request.preferredTeacher,
      });

      let drafts: DraftPlan[] = [];
      if (generate) {
        try {
          drafts = parseDrafts(
            await generate({
              system: buildSystemPrompt(locale),
              prompt: buildUserPrompt(research, request),
            })
          );
        } catch (e) {
          const reason = e instanceof Error ? e.message : String(e);
          onWarning?.(`Model reply not used: ${reason}`);
        }
      }

      return {
        plans: buildPlans(research, drafts, {
          locale,
          preferredTeacher: request.preferredTeacher?.trim(),
          level: request.level,
        }),
        research,
        source: drafts.length ? "model" : "search",
      };
    },
    searchVideos: (query, language = "en") =>
      researcher.searchVideos(query, language),
  };
}
