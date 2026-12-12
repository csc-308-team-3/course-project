-- Existing completed chores retain zero awarded points.
ALTER TABLE chore_instances
  ADD COLUMN IF NOT EXISTS completion_points integer NOT NULL DEFAULT 0
  CHECK (completion_points >= 0);
