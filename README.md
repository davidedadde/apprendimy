# Apprendimy

[![CI](https://github.com/davidedadde/apprendimy/actions/workflows/ci.yml/badge.svg)](https://github.com/davidedadde/apprendimy/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

Apprendimy is an open source study platform that turns a prompt into a structured
course built from free resources.

Describe what you want to learn and answer a few questions. Apprendimy searches
YouTube and the web, then proposes three study plans. Each lesson brings together
a video player, transcript, summary, quizzes and an AI tutor that knows what you
are studying.

**[Live app](https://apprendimy.vercel.app)** · **[Contributing](CONTRIBUTING.md)** · **[Security](SECURITY.md)**

> The interface is currently in Italian. English support is on the [roadmap](#roadmap).

## Features

- **Study plans:** three variants (quick, balanced, in-depth) with different
  depth and length.
- **Real videos only:** video IDs proposed by the model are checked against search
  results, and unknown ones are replaced.
- **Lesson workspace:** player, captions, transcript, summary and notes.
- **Practice:** quizzes and flashcards for each lesson.
- **AI tutor:** chat with the context of the current course and lesson, plus
  attachments.
- **Docs:** a rich text editor with sharing and optional real-time collaboration.
- **Export:** summaries as PDF, DOCX or PPTX.
- **Bring your own credentials:** an OpenAI key for transcription and
  S3-compatible storage, both encrypted at rest.

## How it works

```text
 +----------+     +----------------+     +--------------------------+
 |  Prompt  | --> |  Intake agent  | --> |  Research                |
 |          |     |  level, goal,  |     |  YouTube Data API,       |
 |          |     |  language,time |     |  Tavily, topic scoring   |
 +----------+     +----------------+     +------------+-------------+
                                                      |
                                                      v
                                         +--------------------------+
                                         |  Study plan              |
                                         |  3 variants, video IDs   |
                                         |  checked against results |
                                         +------------+-------------+
                                                      |
                                                      v
                                         +--------------------------+
                                         |  Player / Quiz           |
                                         |  transcript, summary,    |
                                         |  notes, flashcards       |
                                         +------------+-------------+
                                                      |
                                                      v
                                         +--------------------------+
                                         |  AI tutor                |
                                         |  course + lesson context |
                                         +--------------------------+
```

If the language model is unavailable, plans are built directly from the search
results. When a model reaches its rate limit, requests move to the next one.

## Architecture

| Layer | Technology |
|---|---|
| Web app and API | [Next.js 15](https://nextjs.org) App Router, React 19, TypeScript |
| Styling | Tailwind CSS 4, [DADDE UI System](skills/dadde-ui/SKILL.md) |
| Database | [Neon](https://neon.tech) Postgres with [Drizzle ORM](https://orm.drizzle.team) |
| Authentication | [Auth.js](https://authjs.dev) with email and password |
| AI | [Vercel AI SDK](https://ai-sdk.dev) with models hosted on [Groq](https://groq.com) |
| Transcription | YouTube captions, or Whisper on Groq or OpenAI for other media |
| Editor | [Tiptap](https://tiptap.dev), with [Yjs](https://yjs.dev) for collaboration |

```text
app/                 Pages and API routes
components/          React components
lib/
  ai/                Models, prompts and usage tracking
  db/                Drizzle schema and client
  export/            PDF, DOCX and PPTX generation
  media/             Media download, audio extraction and transcription
  net/               Safe requests to user-supplied URLs
  storage/           User-owned S3 storage
  youtube/           Captions and lesson artifacts
  study-planner.ts   Study planner configuration
  user-secrets.ts    Encrypted user credentials
neon/functions/      Optional real-time collaboration server
packages/            Libraries that also work outside the app
skills/              Agent skills
```

## Packages

Two parts of Apprendimy are designed to be used in other projects:

| Package | Description |
|---|---|
| [`@apprendimy/byok`](packages/byok) | Encrypts user API keys, with key rotation and per-user binding |
| [`@apprendimy/study-planner`](packages/study-planner) | Builds study plans from verified videos, with any language model |

Both are on npm: [`@apprendimy/byok`](https://www.npmjs.com/package/@apprendimy/byok) and
[`@apprendimy/study-planner`](https://www.npmjs.com/package/@apprendimy/study-planner).

```bash
npm install @apprendimy/byok @apprendimy/study-planner
```

The [`dadde-ui`](skills/dadde-ui/SKILL.md) skill teaches coding agents the design
system used by the app.

## Getting started

### Requirements

- Node.js 22 or later
- A [Neon](https://neon.tech) Postgres database
- A [Groq](https://console.groq.com) API key, for the AI features

### Local setup

1. Clone the repository and install the dependencies:

   ```bash
   git clone https://github.com/davidedadde/apprendimy.git
   cd apprendimy
   npm ci
   ```

2. Create your environment file:

   ```bash
   cp .env.example .env.local
   ```

3. Generate two different secrets, one for `AUTH_SECRET` and one for
   `APP_ENCRYPTION_KEY`, by running this command twice:

   ```bash
   openssl rand -base64 32
   ```

4. Add the secrets, your Neon connection string and your API keys to
   `.env.local`.

5. Create the database tables:

   ```bash
   npm run db:push
   ```

6. Start the app and open [http://localhost:3000](http://localhost:3000):

   ```bash
   npm run dev
   ```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | Neon Postgres connection string |
| `AUTH_SECRET` | Yes | Signs sessions and collaboration tokens |
| `APP_ENCRYPTION_KEY` | Yes | Encrypts user credentials. See [SECURITY.md](SECURITY.md#app_encryption_key) |
| `APP_ENCRYPTION_KEY_PREVIOUS` | Optional | Old encryption key, only while rotating |
| `AUTH_URL` | Production | Public URL of the app, including `https://` |
| `NEXT_PUBLIC_APP_URL` | Production | Public URL used in links and metadata |
| `GROQ_API_KEY` | Recommended | Study plans, tutor, quizzes, summaries and transcription |
| `YOUTUBE_API_KEY` | Recommended | YouTube Data API v3. Without it, plans contain no videos |
| `TAVILY_API_KEY` | Optional | Web search. Without it, plans link to generic search pages |
| `GROQ_MODEL` | Optional | Default chat model |
| `GROQ_WHISPER_MODEL` | Optional | Whisper model used on Groq |
| `OPENAI_API_KEY` | Optional | Transcription fallback when a user has no key of their own |
| `SUPERADMIN_EMAIL` | Optional | Login for `/superadmin`. Leave empty to disable it |
| `SUPERADMIN_PASSWORD` | Optional | Replace the example value before deploying |
| `SUPERADMIN_SECRET` | Optional | Signs superadmin sessions. Defaults to `AUTH_SECRET` |
| `NEXT_PUBLIC_DOCS_COLLAB_URL` | Optional | WebSocket URL of the collaboration server |
| `ALLOW_PRIVATE_NETWORK_URLS` | Optional | Set to `true` only for local or trusted private storage |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Check types |
| `npm test` | Test the packages |
| `npm run build:packages` | Build the packages |
| `npm run db:push` | Apply the Drizzle schema to the database |
| `npm run db:studio` | Open Drizzle Studio |

## Deployment

1. Import the repository into [Vercel](https://vercel.com).
2. Add the environment variables, with new secrets for production.
3. Run `npm run db:push` against the production database.
4. Deploy.

Real-time collaboration is optional. It runs as a Neon Function
([`neon/functions/docs-collab.ts`](neon/functions/docs-collab.ts)) and needs the
same `AUTH_SECRET` as the app. Without it, documents are still saved automatically.

## Roadmap

**Next**

- [ ] Automated tests for the app

**Later**

- [ ] English interface and prompts
- [ ] More AI providers, and user keys for chat models
- [ ] Shared rate limits across server instances

Suggestions are welcome in the
[issues](https://github.com/davidedadde/apprendimy/issues).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) to set up the project and open your first
pull request.

## License

The source code is released under the [MIT License](LICENSE). Bundled agent
skills, linked study material and the Apprendimy brand have separate terms,
listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
