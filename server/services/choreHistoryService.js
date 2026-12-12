const { getPool } = require('../db');

class ChoreHistoryServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ChoreHistoryServiceError';
    this.status = status;
  }
}

async function withHouseholdMember(userId, householdId, work) {
  const client = await getPool().connect();

  try {
    await client.query('BEGIN');

    // prevent the requesting user's membership from changing mid request
    const result = await client.query(
      `SELECT household_id
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [userId],
    );

    const user = result.rows[0];

    if (!user) {
      throw new ChoreHistoryServiceError(401, 'Authentication is required.');
    }

    if (user.household_id !== householdId) {
      throw new ChoreHistoryServiceError(
        403,
        'You are not a member of this household.',
      );
    }

    const value = await work(client);
    await client.query('COMMIT');
    return value;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function getChoreHistory(
  userId,
  householdId,
  choreId,
  { limit, offset },
) {
  return withHouseholdMember(userId, householdId, async (client) => {
    const choreResult = await client.query(
      `SELECT id, title
       FROM chores
       WHERE id = $1 AND household_id = $2`,
      [choreId, householdId],
    );

    if (!choreResult.rows[0]) {
      throw new ChoreHistoryServiceError(404, 'Chore not found.');
    }

    const result = await client.query(
      `SELECT
         ci.id AS "instanceId",
         ci.assignee_id AS "memberId",
         u.name AS "memberName",
         ci.completed_at AS "completedAt"
       FROM chore_instances ci
       JOIN chores c ON c.id = ci.chore_id
       JOIN users u ON u.id = ci.assignee_id
       WHERE ci.chore_id = $1
         AND c.household_id = $2
         AND ci.completed_at IS NOT NULL
       ORDER BY ci.completed_at DESC, ci.id DESC
       LIMIT $3 OFFSET $4`,
      [choreId, householdId, limit, offset],
    );

    return {
      householdId,
      chore: choreResult.rows[0],
      limit,
      offset,
      history: result.rows,
    };
  });
}

async function getMonthlyStatistics(userId, householdId, range) {
  return withHouseholdMember(userId, householdId, async (client) => {
    const result = await client.query(
      `SELECT
         u.id AS "memberId",
         u.name AS "memberName",
         COUNT(completions.id)::integer AS "completedCount"
       FROM users u
       LEFT JOIN (
         SELECT ci.id, ci.assignee_id
         FROM chore_instances ci
         JOIN chores c ON c.id = ci.chore_id
         WHERE c.household_id = $1
           AND ci.completed_at >= $2::timestamptz
           AND ci.completed_at < $3::timestamptz
       ) completions ON completions.assignee_id = u.id
       WHERE u.household_id = $1
       GROUP BY u.id, u.name
       ORDER BY u.name, u.id`,
      [householdId, range.start, range.endExclusive],
    );

    return {
      householdId,
      month: range.month,
      timezone: 'UTC',
      members: result.rows,
    };
  });
}

module.exports = {
  ChoreHistoryServiceError,
  getChoreHistory,
  getMonthlyStatistics,
};
