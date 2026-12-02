BEGIN;

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  assignment_enabled boolean NOT NULL DEFAULT true,
  due_soon_enabled boolean NOT NULL DEFAULT true,
  due_soon_minutes integer NOT NULL DEFAULT 60
    CHECK (due_soon_minutes BETWEEN 1 AND 10080),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS notifications_one_per_instance_type_idx
  ON notifications (user_id, chore_instance_id, type)
  WHERE chore_instance_id IS NOT NULL;

COMMIT;
