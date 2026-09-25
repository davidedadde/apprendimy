# Apprendimy

Piattaforma di studio gratuito: prompt → domande agente → 3 piani → video (player Apple-like) + trascrizioni/riassunti → quiz/flashcard → tutor AI (BYOK opzionale).

## Stack

- Next.js 15 (App Router) + Tailwind v4
- **Neon** (Postgres) + Drizzle ORM
- **Auth.js** (credentials email/password)
- Vercel AI SDK + OpenAI
- Deploy: Vercel + GitHub
- UI: [DADDE_UI_SYSTEM](UI%20Rules/DADDE_UI_SYSTEM.md)

## Setup locale

1. Crea un progetto [Neon](https://neon.tech) e copia la connection string.
2. Esegui lo schema SQL in [`neon/schema.sql`](neon/schema.sql) (SQL Editor Neon), oppure:

```bash
npm run db:push
```

3. Copia env:

```bash
cp .env.example .env.local
```

4. Compila le variabili:

| Variabile | Note |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `OPENAI_API_KEY` | Chiave piattaforma |
| `APP_ENCRYPTION_KEY` | Secret lungo per cifrare BYOK |
| `TAVILY_API_KEY` | Opzionale |
| `YOUTUBE_API_KEY` | Opzionale |

5. Avvia:

```bash
npm install
npm run dev
```

Apri [http://localhost:3000](http://localhost:3000).

## Deploy Vercel

1. Push su GitHub.
2. Importa il repo su Vercel.
3. Imposta le stesse env vars (`DATABASE_URL`, `AUTH_SECRET`, …).
4. Deploy.

## Flusso

1. Registrati / accedi
2. `/onboarding` — prompt + domande
3. `/plans/choose` — scegli 1 di 3 piani
4. `/study/[id]` — hub lezioni
5. `/watch/[id]` — player + trascrizione + riassunto
6. `/practice/[id]` — flashcard / quiz
7. `/tutor` — chat contestuale
8. `/settings` — BYOK OpenAI

## Fuori v1

- Compilatore / sandbox codice
- Download PDF massivo
- Catalogo libri completo
