jest.mock('../server/db', () => ({
  getPool: jest.fn(),
}));

const { newDb } = require('pg-mem');
const { getPool } = require('../server/db');
const {
  createChore,
  getChoreInstanceDetails,
  setChoreInstanceCompletion,
} = require('../server/services/choreService');

const HOUSEHOLD_ID = '11111111-1111-1111-1111-111111111111';
const CREATOR_ID = '22222222-2222-2222-2222-222222222222';
const ASSIGNEE_ID = '33333333-3333-3333-3333-333333333333';
const OTHER_HOUSEHOLD_ID = '44444444-4444-4444-4444-444444444444';

const validInput = {
  title: 'Wash dishes',
  category: 'Kitchen',
  instructions: 'Wash and put away the dishes.',
  assigneeId: ASSIGNEE_ID,
  dueDate: '2026-10-26',
  recurrenceFrequency: 'one-time',
  recurrenceStartDate: null,
  estimatedDuration: 15,
  dueTime: '18:30',
};

let pool;

beforeEach(async () => {
  jest.clearAllMocks();

  const database = newDb();
  const adapter = database.adapters.createPg();
  pool = new adapter.Pool();

  await pool.query(`
    CREATE TABLE users (
      id uuid PRIMARY KEY,
      household_id uuid,
      name text NOT NULL,
      score integer NOT NULL DEFAULT 0 CHECK (score >= 0)
    );

CREATE TABLE chores (
  id uuid PRIMARY KEY,
  household_id uuid NOT NULL,
  title text NOT NULL,
  category text,
  instructions text NOT NULL,
  estimated_duration integer NOT NULL CHECK (estimated_duration > 0),
  completion_points integer NOT NULL DEFAULT 10,
  recurrence_frequency text NOT NULL,
  recurrence_start_date date
);

    CREATE TABLE chore_instances (
  id uuid PRIMARY KEY,
  chore_id uuid NOT NULL REFERENCES chores(id),
  assignee_id uuid NOT NULL REFERENCES users(id),
  due_date date NOT NULL,
  due_time time NOT NULL,
  status text NOT NULL,
  completed_at timestamp with time zone,
  completion_points integer NOT NULL DEFAULT 0
);

    CREATE TABLE chore_rotations (
      chore_id uuid NOT NULL REFERENCES chores(id),
      user_id uuid NOT NULL REFERENCES users(id),
      position integer NOT NULL CHECK (position > 0),
      PRIMARY KEY (chore_id, user_id),
      UNIQUE (chore_id, position)
    );
  `);

  await pool.query(
    `INSERT INTO users (id, household_id, name)
     VALUES ($1, $3, 'Alex'), ($2, $3, 'Sam')`,
    [CREATOR_ID, ASSIGNEE_ID, HOUSEHOLD_ID],
  );

  getPool.mockReturnValue(pool);
});

afterEach(async () => {
  await pool.end();
});

test('awards ten points once, reverses them once, and awards them again on recompletion', async () => {
  const { instance } = await createChore(CREATOR_ID, HOUSEHOLD_ID, validInput);
  const setCompletion = (completed) =>
    setChoreInstanceCompletion(
      ASSIGNEE_ID,
      HOUSEHOLD_ID,
      instance.id,
      completed,
    );
  const getInstance = async () =>
    (
      await pool.query('SELECT * FROM chore_instances WHERE id = $1', [
        instance.id,
      ])
    ).rows[0];
  const readScores = async () =>
    (await pool.query('SELECT id, score FROM users ORDER BY score DESC')).rows;
  await pool.query('UPDATE users SET score = 5 WHERE id = $1', [CREATOR_ID]);

  expect(await setCompletion(true)).toEqual({ status: 'complete' });
  const completed = await getInstance();
  expect(completed.completed_at).not.toBeNull();
  expect(completed.completion_points).toBe(10);
  await setCompletion(true);
  expect((await getInstance()).completed_at).toEqual(completed.completed_at);
  expect(await readScores()).toEqual([
    { id: ASSIGNEE_ID, score: 10 },
    { id: CREATOR_ID, score: 5 },
  ]);

  expect(await setCompletion(false)).toEqual({ status: 'assigned' });
  await setCompletion(false);
  expect(await getInstance()).toMatchObject({
    completed_at: null,
    completion_points: 0,
  });
  expect(await readScores()).toEqual([
    { id: CREATOR_ID, score: 5 },
    { id: ASSIGNEE_ID, score: 0 },
  ]);

  await setCompletion(true);
  expect((await readScores())[0]).toMatchObject({
    id: ASSIGNEE_ID,
    score: 10,
  });
});

test('undoes an older completion without subtracting unawarded points', async () => {
  const { instance } = await createChore(CREATOR_ID, HOUSEHOLD_ID, validInput);
  await pool.query(
    "UPDATE chore_instances SET status = 'completed' WHERE id = $1",
    [instance.id],
  );

  await expect(
    setChoreInstanceCompletion(ASSIGNEE_ID, HOUSEHOLD_ID, instance.id, false),
  ).resolves.toEqual({ status: 'assigned' });
  const { rows } = await pool.query('SELECT score FROM users WHERE id = $1', [
    ASSIGNEE_ID,
  ]);
  expect(rows[0].score).toBe(0);
});

test('awards the configured points and reverses the amount actually awarded', async () => {
  const { chore, instance } = await createChore(CREATOR_ID, HOUSEHOLD_ID, {
    ...validInput,
    completionPoints: 100,
  });
  const setCompletion = (completed) =>
    setChoreInstanceCompletion(
      ASSIGNEE_ID,
      HOUSEHOLD_ID,
      instance.id,
      completed,
    );
  const getScore = async () =>
    (await pool.query('SELECT score FROM users WHERE id = $1', [ASSIGNEE_ID]))
      .rows[0].score;

  expect(chore.completionPoints).toBe(100);
  await setCompletion(true);
  expect(await getScore()).toBe(100);

  await pool.query('UPDATE chores SET completion_points = 25 WHERE id = $1', [
    chore.id,
  ]);
  await setCompletion(false);
  expect(await getScore()).toBe(0);
  await setCompletion(true);
  expect(await getScore()).toBe(25);
});

test('rejects completion by a different household member', async () => {
  const { instance } = await createChore(CREATOR_ID, HOUSEHOLD_ID, validInput);
  await expect(
    setChoreInstanceCompletion(CREATOR_ID, HOUSEHOLD_ID, instance.id, true),
  ).rejects.toMatchObject({ status: 403 });
  const { rows } = await pool.query(
    'SELECT status, completion_points FROM chore_instances WHERE id = $1',
    [instance.id],
  );
  expect(rows[0]).toEqual({ status: 'assigned', completion_points: 0 });
});

test('rolls back the completion write if the score write fails', async () => {
  const failure = new Error('Score write failed');
  const query = jest
    .fn()
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({
      rows: [
        {
          assignee_id: ASSIGNEE_ID,
          status: 'assigned',
          completed_at: null,
          completion_points: 0,
          award_points: 10,
        },
      ],
    })
    .mockResolvedValueOnce({ rows: [{ household_id: HOUSEHOLD_ID }] })
    .mockResolvedValueOnce({})
    .mockRejectedValueOnce(failure)
    .mockResolvedValueOnce({});
  const release = jest.fn();
  getPool.mockReturnValue({ connect: async () => ({ query, release }) });

  await expect(
    setChoreInstanceCompletion(ASSIGNEE_ID, HOUSEHOLD_ID, CREATOR_ID, true),
  ).rejects.toBe(failure);
  expect(query.mock.calls[1][0]).toContain('FOR UPDATE');
  expect(query.mock.calls[3][0]).toContain('UPDATE chore_instances');
  expect(query.mock.calls[4][0]).toContain('UPDATE users');
  expect(query).toHaveBeenLastCalledWith('ROLLBACK');
  expect(release).toHaveBeenCalledTimes(1);
});

test('saves a one-time chore and its first assignment', async () => {
  const result = await createChore(CREATOR_ID, HOUSEHOLD_ID, validInput);

  const chores = await pool.query('SELECT * FROM chores');
  const instances = await pool.query('SELECT * FROM chore_instances');
  const rotations = await pool.query('SELECT * FROM chore_rotations');

  expect(chores.rows).toHaveLength(1);
  expect(chores.rows[0]).toMatchObject({
    id: result.chore.id,
    household_id: HOUSEHOLD_ID,
    title: validInput.title,
    instructions: validInput.instructions,
    recurrence_frequency: 'one-time',
    recurrence_start_date: null,
  });

  expect(instances.rows).toHaveLength(1);
  expect(instances.rows[0]).toMatchObject({
    chore_id: result.chore.id,
    assignee_id: ASSIGNEE_ID,
    status: 'assigned',
  });
  expect(new Date(instances.rows[0].due_date).toISOString().slice(0, 10)).toBe(
    validInput.dueDate,
  );

  expect(rotations.rows).toHaveLength(0);

  expect(chores.rows[0].estimated_duration).toBe(15);
  expect(instances.rows[0].due_time).toBe('18:30:00');

  expect(result.chore.estimatedDuration).toBe(15);
  expect(result.instance.dueTime).toBe('18:30');
});

test.each(['daily', 'weekly', 'monthly'])(
  'saves a %s chore with the selected assignee first in rotation',
  async (frequency) => {
    const result = await createChore(CREATOR_ID, HOUSEHOLD_ID, {
      ...validInput,
      recurrenceFrequency: frequency,
      recurrenceStartDate: validInput.dueDate,
    });

    const chores = await pool.query('SELECT * FROM chores');
    const rotations = await pool.query(
      'SELECT user_id, position FROM chore_rotations ORDER BY position',
    );

    expect(chores.rows[0].recurrence_frequency).toBe(frequency);
    expect(
      new Date(chores.rows[0].recurrence_start_date).toISOString().slice(0, 10),
    ).toBe(validInput.dueDate);

    expect(rotations.rows).toEqual([
      { user_id: ASSIGNEE_ID, position: 1 },
      { user_id: CREATOR_ID, position: 2 },
    ]);

    expect(result.instance.assigneeId).toBe(ASSIGNEE_ID);
  },
);

test('rejects creation in another household without inserting a chore', async () => {
  await expect(
    createChore(CREATOR_ID, OTHER_HOUSEHOLD_ID, validInput),
  ).rejects.toMatchObject({ status: 403 });

  const chores = await pool.query('SELECT * FROM chores');
  expect(chores.rows).toHaveLength(0);
});

test('rejects an assignee from another household', async () => {
  await pool.query('UPDATE users SET household_id = $1 WHERE id = $2', [
    OTHER_HOUSEHOLD_ID,
    ASSIGNEE_ID,
  ]);

  await expect(
    createChore(CREATOR_ID, HOUSEHOLD_ID, validInput),
  ).rejects.toMatchObject({ status: 400 });

  const chores = await pool.query('SELECT * FROM chores');
  expect(chores.rows).toHaveLength(0);
});

test('returns saved details for a chore instance in the household', async () => {
  const created = await createChore(CREATOR_ID, HOUSEHOLD_ID, validInput);

  const details = await getChoreInstanceDetails(
    CREATOR_ID,
    HOUSEHOLD_ID,
    created.instance.id,
  );

  expect(details).toMatchObject({
    instanceId: created.instance.id,
    choreId: created.chore.id,
    title: validInput.title,
    category: validInput.category,
    instructions: validInput.instructions,
    estimatedDuration: validInput.estimatedDuration,
    recurrenceFrequency: 'one-time',
    recurrenceStartDate: null,
    assigneeId: ASSIGNEE_ID,
    assigneeName: 'Sam',
    dueDate: validInput.dueDate,
    dueTime: validInput.dueTime,
    status: 'assigned',
  });
});

test('rejects details for a user who is not in the household', async () => {
  const created = await createChore(CREATOR_ID, HOUSEHOLD_ID, validInput);

  await pool.query('UPDATE users SET household_id = $1 WHERE id = $2', [
    OTHER_HOUSEHOLD_ID,
    CREATOR_ID,
  ]);

  await expect(
    getChoreInstanceDetails(CREATOR_ID, HOUSEHOLD_ID, created.instance.id),
  ).rejects.toMatchObject({
    status: 403,
    message: 'You are not a member of this household.',
  });
});

test('rejects an unknown chore instance', async () => {
  await expect(
    getChoreInstanceDetails(CREATOR_ID, HOUSEHOLD_ID, OTHER_HOUSEHOLD_ID),
  ).rejects.toMatchObject({
    status: 404,
    message: 'Chore not found.',
  });
});
