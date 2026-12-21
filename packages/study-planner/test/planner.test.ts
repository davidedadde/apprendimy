import assert from "node:assert/strict";
import { test } from "node:test";
import { createStudyPlanner, type StudyPlan } from "../src/index.ts";

const COUNT = 20;
const id = (n: number) => `video-${n}`;
const videoIds = (plan: StudyPlan) =>
  plan.lessons.flatMap((l) => (l.youtubeId ? l.youtubeId : []));

/** Answers like the YouTube and Tavily APIs, without using the network. */
function fakeFetch(options: { playlists?: boolean; fail?: boolean } = {}) {
  const calls: URL[] = [];
  const handler = async (input: unknown) => {
    const url = new URL(String(input));
    calls.push(url);
    if (options.fail) return new Response("quota", { status: 403 });
    if (url.host === "api.tavily.com") {
      return Response.json({
        results: [
          { title: "Python docs", url: "https://docs.python.org/3/", content: "Python tutorial" },
          { title: "Python course", url: "https://www.udemy.com/python", content: "Python" },
        ],
      });
    }
    const items = Array.from({ length: COUNT }, (_, n) => ({
      title: `Python lesson ${n + 1}`,
      channelTitle: `Channel ${n % 5}`,
      n,
    }));
    if (url.pathname.endsWith("/playlistItems")) {
      return Response.json({
        items: items.map((i) => ({
          snippet: { ...i, position: i.n, channelTitle: "Series" },
          contentDetails: { videoId: id(i.n) },
        })),
      });
    }
    if (url.pathname.endsWith("/videos")) {
      const ids = url.searchParams.get("id")!.split(",");
      return Response.json({
        items: ids.map((videoId) => ({
          id: videoId,
          snippet: { defaultAudioLanguage: "en" },
          contentDetails: { duration: "PT1H2M3S" },
        })),
      });
    }
    if (url.searchParams.get("type") === "playlist") {
      return Response.json({
        items: options.playlists
          ? [
              {
                id: { playlistId: "list-1" },
                snippet: { title: "Python full course", description: "", channelTitle: "Series" },
              },
            ]
          : [],
      });
    }
    return Response.json({
      items: items.map((i) => ({
        id: { videoId: id(i.n) },
        snippet: { ...i, description: "" },
      })),
    });
  };
  return { calls, fetch: handler as typeof fetch };
}

const keys = { youtubeApiKey: "yt-secret", tavilyApiKey: "tv-secret" };

test("builds three plans without a model", async () => {
  const planner = createStudyPlanner({ ...keys, fetch: fakeFetch().fetch });
  const { plans, source } = await planner.createPlans({ topic: "I want to learn Python" });

  assert.equal(source, "search");
  assert.deepEqual(plans.map((p) => p.variant), ["quick", "balanced", "deep"]);
  for (const plan of plans) {
    const ids = videoIds(plan);
    assert.ok(ids.length > 0);
    assert.equal(new Set(ids).size, ids.length, "videos are unique in a plan");
    assert.ok(plan.modules.length > 0);
  }
  assert.equal(plans[1]!.lessons.at(-1)!.type, "quiz");
  assert.equal(plans[0]!.lessons.find((l) => l.youtubeId)!.durationSeconds, 3723);
});

test("replaces invented videos and links in the model reply", async () => {
  const lessons = [
    { type: "video", title: "Kept", youtubeId: id(1), sourceUrl: "https://evil.example" },
    { type: "video", title: "Invented", youtubeId: "made-up" },
    { type: "doc", title: "Invented doc", sourceUrl: "javascript:alert(1)" },
    { type: "quiz", title: "Final quiz" },
  ];
  const reply = {
    plans: ["deep", "quick", "balanced"].map((variant) => ({
      variant,
      title: `Title ${variant}`,
      summary: "Summary",
      estimatedHours: 9,
      lessons,
    })),
  };
  const planner = createStudyPlanner({
    ...keys,
    fetch: fakeFetch().fetch,
    generate: async () => `Here it is:\n\`\`\`json\n${JSON.stringify(reply)}\n\`\`\``,
  });
  const { plans, source, research } = await planner.createPlans({ topic: "Python" });

  assert.equal(source, "model");
  const known = new Set(research.videos.map((v) => v.youtubeId));
  for (const plan of plans) {
    assert.equal(plan.title, `Title ${plan.variant}`);
    assert.ok(videoIds(plan).every((v) => known.has(v)));
    assert.ok(!plan.lessons.some((l) => /^Invented/.test(l.title)));
    assert.ok(!JSON.stringify(plan).match(/evil\.example|javascript:/));
    assert.equal(plan.lessons.at(-1)!.title, "Final quiz");
  }
});

test("keeps playlist episodes in order", async () => {
  const planner = createStudyPlanner({ ...keys, fetch: fakeFetch({ playlists: true }).fetch });
  const { plans, research } = await planner.createPlans({ topic: "Python" });

  assert.equal(research.strategy, "playlist");
  for (const plan of plans) {
    const order = videoIds(plan).map((v) => Number(v.split("-")[1]));
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
  }
});

test("falls back to search results when the model fails", async () => {
  for (const generate of [
    async () => "not json",
    async () => '{"plans":[]}',
    async () => {
      throw new Error("rate limit");
    },
  ]) {
    const warnings: string[] = [];
    const planner = createStudyPlanner({
      ...keys,
      fetch: fakeFetch().fetch,
      generate,
      onWarning: (m) => warnings.push(m),
    });
    const { plans, source } = await planner.createPlans({ topic: "Python" });
    assert.equal(source, "search");
    assert.equal(plans.length, 3);
    assert.equal(warnings.length, 1);
  }
});

test("reports provider errors without exposing API keys", async () => {
  const warnings: string[] = [];
  const planner = createStudyPlanner({
    ...keys,
    fetch: fakeFetch({ fail: true }).fetch,
    onWarning: (m) => warnings.push(m),
  });
  const { plans } = await planner.createPlans({ topic: "Python" });
  assert.equal(plans.length, 3);
  assert.ok(plans.every((p) => videoIds(p).length === 0 && p.lessons.length > 0));
  assert.ok(warnings.length > 0);
  assert.ok(!warnings.join().includes("secret"));
});

test("works offline: no keys, no requests", async () => {
  const fake = fakeFetch();
  const planner = createStudyPlanner({ fetch: fake.fetch, locale: "it" });
  const { plans } = await planner.createPlans({ topic: "Python", language: "it" });
  assert.equal(fake.calls.length, 0);
  assert.match(plans[1]!.summary, /^Percorso/);
  assert.deepEqual(await planner.searchVideos("Python"), []);
});

test("excludes paywalled and off-topic results", async () => {
  const planner = createStudyPlanner({ ...keys, fetch: fakeFetch().fetch });
  const python = await planner.createPlans({ topic: "Python" });
  assert.ok(!python.research.web.some((w) => w.url.includes("udemy")));
  const piano = await planner.createPlans({ topic: "Piano" });
  assert.equal(piano.research.videos.length, 0);
});
