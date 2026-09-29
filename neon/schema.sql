-- Apprendimy schema for Neon Postgres
-- Paste into Neon SQL Editor, or: npm run db:push

create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  name text,
  preferences jsonb not null default '{}'::jsonb,
  encrypted_api_keys jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  prompt text not null,
  intake jsonb not null default '[]'::jsonb,
  status text not null default 'intake'
    check (status in ('intake', 'researching', 'plans_ready', 'enrolled', 'abandoned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists plan_candidates (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references study_sessions(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  variant text not null check (variant in ('veloce', 'bilanciato', 'approfondito')),
  title text not null,
  summary text not null,
  estimated_hours numeric,
  modules jsonb not null default '[]'::jsonb,
  lessons_draft jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  session_id uuid references study_sessions(id) on delete set null,
  plan_candidate_id uuid references plan_candidates(id) on delete set null,
  title text not null,
  summary text,
  cover_url text,
  accent_color text default '#c8f06a',
  kind text not null default 'ai',
  visibility text not null default 'private',
  share_slug text unique,
  share_code text,
  vote_score int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists course_shares (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments(id) on delete cascade,
  shared_with_user_id uuid not null references users(id) on delete cascade,
  created_by_user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint course_shares_unique unique (enrollment_id, shared_with_user_id)
);

create table if not exists course_votes (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  value int not null default 1,
  created_at timestamptz not null default now(),
  constraint course_votes_unique unique (enrollment_id, user_id)
);

create table if not exists lessons (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  sort_order int not null default 0,
  title text not null,
  author text,
  type text not null check (type in ('video', 'doc', 'quiz')),
  youtube_id text,
  source_url text,
  duration_seconds int,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists lesson_artifacts (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references lessons(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  transcript jsonb,
  summary_md text,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'ready', 'failed')),
  error text,
  progress jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  completed boolean not null default false,
  video_percent numeric not null default 0,
  last_position_seconds numeric not null default 0,
  updated_at timestamptz not null default now()
);

create unique index if not exists progress_user_lesson_idx on progress(user_id, lesson_id);

create table if not exists cards (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  front text not null,
  back text not null,
  created_at timestamptz not null default now()
);

create table if not exists quizzes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references quizzes(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  answers jsonb not null default '[]'::jsonb,
  score numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists tutor_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  enrollment_id uuid references enrollments(id) on delete set null,
  lesson_id uuid references lessons(id) on delete set null,
  title text,
  created_at timestamptz not null default now()
);

create table if not exists tutor_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references tutor_threads(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_study_sessions_user on study_sessions(user_id);
create index if not exists idx_plan_candidates_session on plan_candidates(session_id);
create index if not exists idx_lessons_enrollment on lessons(enrollment_id);

-- Apprendimy Docs workspace
create table if not exists study_doc_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  parent_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists study_docs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id) on delete cascade,
  folder_id uuid references study_doc_folders(id) on delete set null,
  title text not null default 'Documento senza titolo',
  content jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  yjs_state text,
  plain_preview text,
  source_lesson_id uuid references lessons(id) on delete set null,
  source_enrollment_id uuid references enrollments(id) on delete set null,
  share_slug text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists study_doc_shares (
  id uuid primary key default gen_random_uuid(),
  doc_id uuid not null references study_docs(id) on delete cascade,
  shared_with_user_id uuid not null references users(id) on delete cascade,
  role text not null default 'edit',
  created_at timestamptz not null default now()
);
