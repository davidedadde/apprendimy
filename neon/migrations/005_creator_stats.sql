-- Creator analytics: clone lineage + course visits
ALTER TABLE enrollments
  ADD COLUMN IF NOT EXISTS cloned_from_id uuid;

CREATE INDEX IF NOT EXISTS enrollments_cloned_from_idx
  ON enrollments (cloned_from_id);

ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS source_lesson_id uuid;

CREATE INDEX IF NOT EXISTS lessons_source_lesson_idx
  ON lessons (source_lesson_id);

CREATE TABLE IF NOT EXISTS course_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_viewed_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS course_visits_unique
  ON course_visits (enrollment_id, user_id);
