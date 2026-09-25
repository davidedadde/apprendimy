-- Capítulos / chapters to group lessons within a course
CREATE TABLE IF NOT EXISTS course_chapters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS chapter_id uuid REFERENCES course_chapters(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS course_chapters_enrollment_idx
  ON course_chapters (enrollment_id, sort_order);
