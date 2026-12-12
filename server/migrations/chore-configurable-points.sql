-- Existing chore definitions use the default for future completions.
-- Previously recorded awards and user scores stay as they are.
ALTER TABLE chores
  ADD COLUMN IF NOT EXISTS completion_points integer NOT NULL DEFAULT 10
  CHECK (completion_points BETWEEN 10 AND 100);
