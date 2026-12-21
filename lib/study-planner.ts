import { createStudyPlanner, type GenerateText } from "@apprendimy/study-planner";

/** The planner package configured with the platform API keys. */
export function studyPlanner(generate?: GenerateText) {
  return createStudyPlanner({
    youtubeApiKey: process.env.YOUTUBE_API_KEY,
    tavilyApiKey: process.env.TAVILY_API_KEY,
    locale: "it",
    generate,
    onWarning: (message) => console.warn(`[study-planner] ${message}`),
  });
}
