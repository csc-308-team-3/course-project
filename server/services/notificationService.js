const { getPool } = require('../db');

class NotificationServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'NotificationServiceError';
    this.status = status;
  }
}

function normalizePreferences(preferences) {
  const value = {};

  if (preferences.assignmentEnabled !== undefined) {
    if (typeof preferences.assignmentEnabled !== 'boolean') {
      throw new NotificationServiceError(400, 'assignmentEnabled must be true or false.');
    }
    value.assignmentEnabled = preferences.assignmentEnabled;
  }

  if (preferences.dueSoonEnabled !== undefined) {
    if (typeof preferences.dueSoonEnabled !== 'boolean') {
      throw new NotificationServiceError(400, 'dueSoonEnabled must be true or false.');
    }
    value.dueSoonEnabled = preferences.dueSoonEnabled;
  }

  if (preferences.dueSoonMinutes !== undefined) {
    if (!Number.isInteger(preferences.dueSoonMinutes) || preferences.dueSoonMinutes < 1 || preferences.dueSoonMinutes > 10080) {
      throw new NotificationServiceError(400, 'dueSoonMinutes must be an integer from 1 to 10080.');
    }
    value.dueSoonMinutes = preferences.dueSoonMinutes;
  }

  if (Object.keys(value).length === 0) {
    throw new NotificationServiceError(400, 'Provide at least one notification preference.');
  }

  return value;
}

function mapPreferences(row) {
  return {
    assignmentEnabled: row.assignmentEnabled,
    dueSoonEnabled: row.dueSoonEnabled,
    dueSoonMinutes: row.dueSoonMinutes,
  };
}

async function getPreferences(userId) {
  const result = await getPool().query(
    `SELECT assignment_enabled AS "assignmentEnabled", due_soon_enabled AS "dueSoonEnabled",
            due_soon_minutes AS "dueSoonMinutes"
     FROM notification_preferences WHERE user_id = $1`,
    [userId],
  );

  return result.rows[0]
    ? mapPreferences(result.rows[0])
    : { assignmentEnabled: true, dueSoonEnabled: true, dueSoonMinutes: 60 };
}

async function updatePreferences(userId, preferences) {
  const value = normalizePreferences(preferences);
  const current = await getPreferences(userId);
  const next = { ...current, ...value };
  const result = await getPool().query(
    `INSERT INTO notification_preferences (user_id, assignment_enabled, due_soon_enabled, due_soon_minutes)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET
       assignment_enabled = EXCLUDED.assignment_enabled,
       due_soon_enabled = EXCLUDED.due_soon_enabled,
       due_soon_minutes = EXCLUDED.due_soon_minutes,
       updated_at = now()
     RETURNING assignment_enabled AS "assignmentEnabled", due_soon_enabled AS "dueSoonEnabled",
               due_soon_minutes AS "dueSoonMinutes"`,
    [userId, next.assignmentEnabled, next.dueSoonEnabled, next.dueSoonMinutes],
  );

  return mapPreferences(result.rows[0]);
}

async function createAssignmentNotification(client, assignment) {
  const result = await client.query(
    `INSERT INTO notifications (user_id, chore_instance_id, type, message)
     SELECT $1, $2, 'chore_assigned', $3
     WHERE COALESCE((SELECT assignment_enabled FROM notification_preferences WHERE user_id = $1), true)
     ON CONFLICT (user_id, chore_instance_id, type) WHERE chore_instance_id IS NOT NULL DO NOTHING
     RETURNING id, type, message, sent_at AS "sentAt"`,
    [
      assignment.assigneeId,
      assignment.id,
      `You were assigned “${assignment.title}” due on ${assignment.dueDate}.`,
    ],
  );

  return result.rows[0] ?? null;
}

async function createDueSoonReminders(userId) {
  const result = await getPool().query(
    `INSERT INTO notifications (user_id, chore_instance_id, type, message)
     SELECT ci.assignee_id, ci.id, 'chore_due_soon',
       '“' || chores.title || '” is due soon.'
     FROM chore_instances ci
     JOIN chores ON chores.id = ci.chore_id
     LEFT JOIN notification_preferences preferences ON preferences.user_id = ci.assignee_id
     WHERE ci.assignee_id = $1
       AND COALESCE(preferences.due_soon_enabled, true)
       AND ci.completed_at IS NULL
       AND ci.status NOT IN ('complete', 'completed')
       AND (ci.due_date + ci.due_time) > now()
       AND (ci.due_date + ci.due_time) <= now()
           + (COALESCE(preferences.due_soon_minutes, 60) * interval '1 minute')
     ON CONFLICT (user_id, chore_instance_id, type) WHERE chore_instance_id IS NOT NULL DO NOTHING
     RETURNING id, chore_instance_id AS "choreInstanceId", type, message, sent_at AS "sentAt"`,
    [userId],
  );

  return result.rows;
}

module.exports = {
  NotificationServiceError,
  createAssignmentNotification,
  createDueSoonReminders,
  getPreferences,
  updatePreferences,
};
