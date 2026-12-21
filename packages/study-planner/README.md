# @apprendimy/study-planner

Turn a topic into three study plans built from free resources, with any language
model.

Language models invent video links. This library searches first, lets the model
design the course, then replaces every video and link that was not in the search
results.

- **Real videos:** IDs always come from the YouTube Data API
- **Any model:** you pass a function that takes a prompt and returns text
- **Works without a model:** plans are then built from the search results
- **Playlist aware:** keeps the order of a good course playlist
- **No dependencies**, typed, runs wherever `fetch` is available

## Install

```bash
npm install @apprendimy/study-planner
```

## Usage

This example uses the [Vercel AI SDK](https://ai-sdk.dev), which is not required:

```ts
import { createStudyPlanner } from "@apprendimy/study-planner";
import { openai } from "@ai-sdk/openai";
import { generateText } from "ai";

const planner = createStudyPlanner({
  youtubeApiKey: process.env.YOUTUBE_API_KEY,
  tavilyApiKey: process.env.TAVILY_API_KEY,
  generate: async ({ system, prompt }) => {
    const { text } = await generateText({
      model: openai("your-model-id"),
      system,
      prompt,
    });
    return text;
  },
});

const { plans, source } = await planner.createPlans({
  topic: "Python for data analysis",
  level: "beginner",
  hoursPerWeek: 5,
});

for (const plan of plans) {
  console.log(plan.variant, plan.title, plan.lessons.length);
}
```

## How it works

```text
topic -> search YouTube and the web -> rank by topic and language
      -> model drafts 3 plans       -> check every video and link
      -> quick, balanced and deep plans
```

If the model fails or returns invalid JSON, you still get three plans and
`source` is `"search"` instead of `"model"`.

## API

### `createStudyPlanner(options)`

| Option | Description |
|---|---|
| `generate` | `({ system, prompt }) => Promise<string>`. Calls your model |
| `youtubeApiKey` | [YouTube Data API v3](https://developers.google.com/youtube/v3) key. Without it there are no videos |
| `tavilyApiKey` | [Tavily](https://tavily.com) key. Without it, documents link to generic search pages |
| `locale` | Language of titles and summaries: `"en"` (default) or `"it"` |
| `fetch` | Custom `fetch`, for example to add caching |
| `onWarning` | Called with a message when a provider or the model fails |

### `planner.createPlans(request)`

| Field | Description |
|---|---|
| `topic` | What to learn. Full sentences are fine |
| `language` | Language of the material: `"en"` (default), `"it"` or `"mix"` |
| `level` | `"beginner"`, `"intermediate"` or `"advanced"` |
| `hoursPerWeek` | Time available |
| `preferredTeacher` | Teacher or channel to prefer |
| `notes` | Extra context for the model |

Returns `{ plans, research, source }`. Each plan has a `variant`, `title`,
`summary`, `estimatedHours`, `modules` and `lessons`.

A video lesson without a `youtubeId` means that no video was found.

### `planner.searchVideos(query, language?)`

Returns ranked videos without creating a plan.

### `createResearcher(options)`

The search and ranking step alone, for building your own planner.

## Good to know

- One `createPlans` call makes several YouTube searches, which use a large part of
  the default daily quota. Cache results for popular topics.
- Topic and language detection is tuned for English and Italian.
- Text from search results is sent to your model. Do not give the `generate`
  function access to tools or private data.
- Keep your API keys on the server.

## License

MIT
