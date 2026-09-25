-- Course accent color for thumbs / progress / badges
ALTER TABLE enrollments
  ADD COLUMN IF NOT EXISTS accent_color text DEFAULT '#c8f06a';
