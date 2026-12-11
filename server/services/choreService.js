const { randomUUID } = require('node:crypto');
const { getPool } = require('../db');

const { DEFAULT_COMPLETION_POINTS } = require('../utils/choreValidation');

class ChoreServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ChoreServiceError';
    this.status = status;
  }
}

function formatDate(value) {
  if (!value) {
    return null;
  }

  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10);
}

function formatTime(value) {
  if (!value) {
    return null;
  }

  return value instanceof Date
    ? value.toISOString().slice(11, 16)
    : String(value).slice(0, 5);
}

async function createChore(userId, householdId, input) {
  const client = await getPool().connect();
  const completionPoints = input.completionPoints ?? DEFAULT_COMPLETION_POINTS;

  try {
    await client.query('BEGIN');

    // lock both users so their memberships cannot change during creation
    const users = await client.query(
      `SELECT id, household_id
       FROM users
       WHERE id IN ($1, $2)
       ORDER BY id
       FOR UPDATE`,
      [userId, input.assigneeId],
    );

    const creator = users.rows.find((user) => user.id === userId);

    if (!creator) {
      throw new ChoreServiceError(401, 'Authentication is required.');
    }

    if (creator.household_id !== householdId) {
      throw new ChoreServiceError(
        403,
        'You are not a member of this household.',
      );
    }

    const assignee = users.rows.find((user) => user.id === input.assigneeId);

    if (!assignee || assignee.household_id !== householdId) {
      throw new ChoreServiceError(
        400,
        'The assigned roommate must belong to this household.',
      );
    }

    const choreId = randomUUID();

    await client.query(
      `INSERT INTO chores (
     id, household_id, title, category, instructions,
     estimated_duration, recurrence_frequency, recurrence_start_date, completion_points
   )
   VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        choreId,
        householdId,
        input.title,
        input.category,
        input.instructions,
        input.estimatedDuration,
        input.recurrenceFrequency,
        input.recurrenceStartDate,
        completionPoints,
      ],
    );

    const instance = {
      id: randomUUID(),
      choreId,
      assigneeId: input.assigneeId,
      dueDate: input.dueDate,
      dueTime: input.dueTime,
      status: 'assigned',
    };

    await client.query(
      `INSERT INTO chore_instances (
         id, chore_id, assignee_id, due_date, due_time, status
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        instance.id,
        choreId,
        instance.assigneeId,
        instance.dueDate,
        instance.dueTime,
        instance.status,
      ],
    );

    if (input.recurrenceFrequency !== 'one-time') {
      const members = await client.query(
        `SELECT id
         FROM users
         WHERE household_id = $1
         ORDER BY name, id`,
        [householdId],
      );

      // start with the chosen assignee, followed by the other roommates
      const rotationOrder = [
        input.assigneeId,
        ...members.rows
          .map((member) => member.id)
          .filter((id) => id !== input.assigneeId),
      ];

      for (let position = 0; position < rotationOrder.length; position += 1) {
        await client.query(
          `INSERT INTO chore_rotations (chore_id, user_id, "position")
           VALUES ($1, $2, $3)`,
          [choreId, rotationOrder[position], position + 1],
        );
      }
    }

    await client.query('COMMIT');

    return {
      chore: {
        id: choreId,
        householdId,
        title: input.title,
        category: input.category,
        instructions: input.instructions,
        estimatedDuration: input.estimatedDuration,
        completionPoints,
        recurrenceFrequency: input.recurrenceFrequency,
        recurrenceStartDate: input.recurrenceStartDate,
      },
      instance,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function getChoreInstanceDetails(userId, householdId, instanceId) {
  const membership = await getPool().query(
    'SELECT household_id FROM users WHERE id = $1',
    [userId],
  );

  if (!membership.rows[0]) {
    throw new ChoreServiceError(401, 'Authentication is required.');
  }

  if (membership.rows[0].household_id !== householdId) {
    throw new ChoreServiceError(403, 'You are not a member of this household.');
  }

  const result = await getPool().query(
    `
      SELECT
        chore_instances.id AS "instanceId",
        chores.id AS "choreId",
        chores.title,
        COALESCE(chores.category, 'Uncategorized') AS category,
        chores.instructions,
        chores.estimated_duration AS "estimatedDuration",
        chores.recurrence_frequency AS "recurrenceFrequency",
        chores.recurrence_start_date AS "recurrenceStartDate",
        chore_instances.assignee_id AS "assigneeId",
        users.name AS "assigneeName",
        chore_instances.due_date AS "dueDate",
        chore_instances.due_time AS "dueTime",
        CASE
          WHEN chore_instances.completed_at IS NOT NULL
            OR chore_instances.status IN ('complete', 'completed')
            THEN 'complete'
          ELSE chore_instances.status
        END AS status
      FROM chore_instances
      JOIN chores ON chores.id = chore_instances.chore_id
      JOIN users ON users.id = chore_instances.assignee_id
      WHERE chore_instances.id = $1
        AND chores.household_id = $2
        AND users.household_id = $2
    `,
    [instanceId, householdId],
  );

  if (!result.rows[0]) {
    throw new ChoreServiceError(404, 'Chore not found.');
  }

  const chore = result.rows[0];

  return {
    ...chore,
    recurrenceStartDate: formatDate(chore.recurrenceStartDate),
    dueDate: formatDate(chore.dueDate),
    dueTime: formatTime(chore.dueTime),
  };
}

async function setChoreInstanceCompletion(
  userId,
  householdId,
  instanceId,
  completed,
) {
  const client = await getPool().connect();

  try {
    await client.query('BEGIN');

    const {
      rows: [instance],
    } = await client.query(
      `SELECT chore_instances.assignee_id, chore_instances.status,
              chore_instances.completed_at, chore_instances.completion_points,
              chores.completion_points AS award_points
       FROM chore_instances
       JOIN chores ON chores.id = chore_instances.chore_id
       WHERE chore_instances.id = $1 AND chores.household_id = $2
       FOR UPDATE`,
      [instanceId, householdId],
    );
    const {
      rows: [member],
    } = await client.query(
      'SELECT household_id FROM users WHERE id = $1 FOR UPDATE',
      [userId],
    );

    if (!member) {
      throw new ChoreServiceError(401, 'Authentication is required.');
    }
    if (member.household_id !== householdId) {
      throw new ChoreServiceError(
        403,
        'You are not a member of this household.',
      );
    }
    if (!instance) {
      throw new ChoreServiceError(404, 'Chore not found.');
    }
    if (instance.assignee_id !== userId) {
      throw new ChoreServiceError(
        403,
        'Only the assigned roommate can update this chore.',
      );
    }

    const wasCompleted =
      instance.completed_at !== null ||
      ['complete', 'completed'].includes(instance.status);
    let status = completed ? 'complete' : instance.status;

    if (completed !== wasCompleted) {
      if (!completed) {
        status = 'assigned';
      }
      const points = completed ? instance.award_points : 0;
      const adjustment = points - instance.completion_points;

      await client.query(
        `UPDATE chore_instances
         SET status = $2,
             completed_at = CASE WHEN $3::boolean THEN NOW() ELSE NULL END,
             completion_points = $4
         WHERE id = $1`,
        [instanceId, status, completed, points],
      );
      if (adjustment !== 0) {
        await client.query(
          'UPDATE users SET score = score + $2 WHERE id = $1',
          [instance.assignee_id, adjustment],
        );
      }
    }

    await client.query('COMMIT');
    return { status };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  ChoreServiceError,
  createChore,
  getChoreInstanceDetails,
  setChoreInstanceCompletion,
};
