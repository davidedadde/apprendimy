# Contributing to Apprendimy

Thanks for helping. Bug reports, fixes, documentation and translations are all
welcome. By taking part you agree to follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Opening an issue

- Search [existing issues](https://github.com/davidedadde/apprendimy/issues) first.
- Use the bug report or feature request template.
- Report security problems privately, as described in [SECURITY.md](SECURITY.md).
- For a large change, open an issue before writing code so we can agree on the
  approach.

## Development setup

You need Node.js 22 or later, npm, and a PostgreSQL database on
[Neon](https://neon.tech). The free plan is enough.

1. Fork the repository, then clone your fork:

   ```bash
   git clone https://github.com/<your-username>/apprendimy.git
   cd apprendimy
   npm ci
   ```

2. Create your environment file and fill in at least `DATABASE_URL`,
   `AUTH_SECRET` and `APP_ENCRYPTION_KEY`. The [README](README.md#environment-variables)
   describes every variable.

   ```bash
   cp .env.example .env.local
   ```

3. Create the tables and start the app:

   ```bash
   npm run db:push
   npm run dev
   ```

Use a separate database or Neon branch for development. `db:push` changes the
schema of whatever database `DATABASE_URL` points to.

## Making a change

1. Create a branch from `main`, for example `feat/quiz-export` or
   `fix/caption-timing`.
2. Keep the change focused on one topic.
3. Run the same checks as CI:

   ```bash
   npm run lint
   npx tsc --noEmit
   npm test
   npm run build:packages
   npm run build
   ```

4. Try the change in the browser.

### Guidelines

- **TypeScript:** strict mode is on. Avoid `any` and `@ts-ignore`.
- **Packages:** code in `packages/` cannot import from the app or read
  environment variables. The app uses the source directly, so no build is needed
  during development. Add tests for every change.
- **Database:** `lib/db/schema.ts` is the source of truth. Describe schema
  changes in the pull request.
- **Authorization:** API routes check the user and resource ownership
  themselves. The middleware does not protect them.
- **Secrets:** never log, return or commit keys. Encrypt stored credentials with
  `lib/user-secrets.ts`.
- **User-supplied URLs:** fetch them on the server only through
  `lib/net/safe-fetch.ts`.
- **Environment variables:** add new ones to both `.env.example` and the README.
- **Interface:** follow [DADDE UI System](skills/dadde-ui/SKILL.md). The
  interface is currently in Italian; code, commits and documentation are in
  English.

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<optional scope>): <short description>
```

| Type | Use it for |
|---|---|
| `feat` | A new feature |
| `fix` | A bug fix |
| `docs` | Documentation only |
| `refactor` | A code change with no change in behavior |
| `perf` | A performance improvement |
| `test` | Adding or fixing tests |
| `ci` | CI configuration |
| `chore` | Tooling, dependencies and maintenance |

Examples: `feat(quiz): add spaced repetition`, `fix(player): keep caption language`.

Mark breaking changes with `!`, as in `feat(api)!: rename plan variants`, and
explain them in the commit body.

## Pull requests

- Fill in the template and link the related issue.
- Add screenshots for interface changes.
- Make sure CI passes.
- Contributions are released under the [MIT License](LICENSE).
