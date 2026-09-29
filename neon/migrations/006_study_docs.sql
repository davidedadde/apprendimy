-- Apprendimy Docs workspace
CREATE TABLE IF NOT EXISTS study_doc_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  parent_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS study_doc_folders_user_idx
  ON study_doc_folders (user_id);

CREATE TABLE IF NOT EXISTS study_docs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  folder_id uuid REFERENCES study_doc_folders(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'Documento senza titolo',
  content jsonb NOT NULL DEFAULT '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  yjs_state text,
  plain_preview text,
  source_lesson_id uuid REFERENCES lessons(id) ON DELETE SET NULL,
  source_enrollment_id uuid REFERENCES enrollments(id) ON DELETE SET NULL,
  share_slug text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS study_docs_owner_idx ON study_docs (owner_id);
CREATE INDEX IF NOT EXISTS study_docs_folder_idx ON study_docs (folder_id);
CREATE INDEX IF NOT EXISTS study_docs_updated_idx ON study_docs (updated_at DESC);

-- Partial unique: one doc per owner+lesson when lesson is set
CREATE UNIQUE INDEX IF NOT EXISTS study_docs_owner_source_lesson_idx
  ON study_docs (owner_id, source_lesson_id)
  WHERE source_lesson_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS study_doc_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_id uuid NOT NULL REFERENCES study_docs(id) ON DELETE CASCADE,
  shared_with_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'edit',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS study_doc_shares_unique
  ON study_doc_shares (doc_id, shared_with_user_id);
