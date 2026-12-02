jest.mock('../server/db', () => ({
  getPool: jest.fn(),
}));

const { newDb, DataType } = require('pg-mem');
const { getPool } = require('../server/db');
const { getBoardOfShame } = require('../server/services/boardOfShameService');

const HOUSEHOLD_ID = '11111111-1111-1111-1111-111111111111';
const OTHER_HOUSEHOLD_ID = '99999999-9999-9999-9999-999999999999';
const ALEX_ID = '22222222-2222-2222-2222-222222222222';
const SAM_ID = '33333333-3333-3333-3333-333333333333';
const OUTSIDER_ID = '44444444-4444-4444-4444-444444444444';

// Due dates far in the past and future, so results never depend on today.
const PAST = '2020-01-01';
const FUTURE = '2099-01-01';

let pool;
let nextId = 1;

function uuid() {
  const suffix = String(nextId).padStart(12, '0');
  nextId += 1;

  return `aaaaaaaa-aaaa-aaaa-aaaa-${suffix}`;
}

async function addChore({
  householdId = HOUSEHOLD_ID,
  title = 'Take out trash',
  assigneeId = ALEX_ID,
  dueDate = PAST,
  dueTime = '09:00',
  status = 'assigned',
  completedAt = null,
} = {}) {
  const choreId = uuid();
  const instanceId = uuid();

  await pool.query(
    'INSERT INTO chores (id, household_id, title) VALUES ($1, $2, $3)',
    [choreId, householdId, title],
  );
  await pool.query(
    `INSERT INTO chore_instances
       (id, chore_id, assignee_id, due_date, due_time, status, completed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [instanceId, choreId, assigneeId, dueDate, dueTime, status, completedAt],
  );

  return instanceId;
}

beforeEach(async () => {
  const database = newDb();

  database.public.registerFunction({
    name: 'to_char',
    args: [DataType.date, DataType.text],
    returns: DataType.text,
    implementation: (date) => new Date(date).toISOString().slice(0, 10),
  });

  const { Pool } = database.adapters.createPg();
  pool = new Pool();
  getPool.mockReturnValue(pool);

  await pool.query(`
    CREATE TABLE users (
      id uuid PRIMARY KEY,
      household_id uuid,
      name text NOT NULL
    );
    CREATE TABLE chores (
      id uuid PRIMARY KEY,
      household_id uuid NOT NULL,
      title text NOT NULL
    );
    CREATE TABLE chore_instances (
      id uuid PRIMARY KEY,
      chore_id uuid NOT NULL REFERENCES chores(id),
      assignee_id uuid NOT NULL REFERENCES users(id),
      due_date date NOT NULL,
      due_time time NOT NULL,
      status text NOT NULL,
      completed_at timestamptz
    );
  `);
  // missed_chores is not created here: the service creates it from
  // server/migrations/missed-chores.sql the first time the board loads.

  await pool.query(
    `INSERT INTO users (id, household_id, name) VALUES
       ($1, $2, 'Alex'), ($3, $2, 'Sam'), ($4, $5, 'Outsider')`,
    [ALEX_ID, HOUSEHOLD_ID, SAM_ID, OUTSIDER_ID, OTHER_HOUSEHOLD_ID],
  );
});

async function missedRows() {
  const { rows } = await pool.query(
    'SELECT chore_instance_id, user_id FROM missed_chores',
  );

  return rows;
}

describe('board of shame service with an in-memory database', () => {
  test('records an overdue unfinished chore under its assignee', async () => {
    const instanceId = await addChore({ title: 'Wash dishes' });

    const board = await getBoardOfShame(HOUSEHOLD_ID);

    expect(board).toHaveLength(1);
    expect(board[0]).toMatchObject({
      choreInstanceId: instanceId,
      title: 'Wash dishes',
      userId: ALEX_ID,
      userName: 'Alex',
      completedAt: null,
    });
    expect(board[0].missedAt).toBeTruthy();
  });

  test('does not record chores that are not due yet', async () => {
    await addChore({ dueDate: FUTURE });

    expect(await getBoardOfShame(HOUSEHOLD_ID)).toEqual([]);
    expect(await missedRows()).toEqual([]);
  });

  test('does not record chores finished before they were checked', async () => {
    await addChore({ status: 'complete' });
    await addChore({ completedAt: '2019-12-31T12:00:00Z' });

    expect(await getBoardOfShame(HOUSEHOLD_ID)).toEqual([]);
    expect(await missedRows()).toEqual([]);
  });

  test('loading the board repeatedly records each missed chore once', async () => {
    await addChore();

    await getBoardOfShame(HOUSEHOLD_ID);
    await getBoardOfShame(HOUSEHOLD_ID);
    const board = await getBoardOfShame(HOUSEHOLD_ID);

    expect(board).toHaveLength(1);
    expect(await missedRows()).toHaveLength(1);
  });

  test('a missed chore stays on the board after it is completed late', async () => {
    const instanceId = await addChore();
    await getBoardOfShame(HOUSEHOLD_ID);

    await pool.query(
      `UPDATE chore_instances
       SET status = 'complete', completed_at = '2020-01-02T10:00:00Z'
       WHERE id = $1`,
      [instanceId],
    );
    const board = await getBoardOfShame(HOUSEHOLD_ID);

    expect(board).toHaveLength(1);
    expect(board[0].choreInstanceId).toBe(instanceId);
    expect(new Date(board[0].completedAt).toISOString()).toBe(
      '2020-01-02T10:00:00.000Z',
    );
  });

  test('keeps the roommate who missed it if the chore is reassigned', async () => {
    const instanceId = await addChore({ assigneeId: ALEX_ID });
    await getBoardOfShame(HOUSEHOLD_ID);

    await pool.query(
      'UPDATE chore_instances SET assignee_id = $1 WHERE id = $2',
      [SAM_ID, instanceId],
    );
    const board = await getBoardOfShame(HOUSEHOLD_ID);

    expect(board).toHaveLength(1);
    expect(board[0]).toMatchObject({ userId: ALEX_ID, userName: 'Alex' });
  });

  test("never returns another household's missed chores", async () => {
    await addChore({ title: 'Our chore' });
    await addChore({
      householdId: OTHER_HOUSEHOLD_ID,
      assigneeId: OUTSIDER_ID,
      title: 'Their chore',
    });

    await getBoardOfShame(OTHER_HOUSEHOLD_ID);
    const board = await getBoardOfShame(HOUSEHOLD_ID);

    expect(board.map((chore) => chore.title)).toEqual(['Our chore']);
  });

  test('creates the missed chores table when it does not exist yet', async () => {
    const before = await pool.query(
      "SELECT 1 FROM information_schema.tables WHERE table_name = 'missed_chores'",
    );
    expect(before.rows).toHaveLength(0);

    await addChore();
    const board = await getBoardOfShame(HOUSEHOLD_ID);

    expect(board).toHaveLength(1);
    expect(await missedRows()).toHaveLength(1);
  });

  test('lists the most recently missed chores first', async () => {
    await getBoardOfShame(HOUSEHOLD_ID);
    const older = await addChore({ title: 'Older', assigneeId: SAM_ID });
    const newer = await addChore({ title: 'Newer' });
    await pool.query(
      `INSERT INTO missed_chores (chore_instance_id, user_id, missed_at)
       VALUES ($1, $2, '2020-01-05T00:00:00Z'), ($3, $4, '2020-01-09T00:00:00Z')`,
      [older, SAM_ID, newer, ALEX_ID],
    );

    const board = await getBoardOfShame(HOUSEHOLD_ID);

    expect(board.map((chore) => chore.title)).toEqual(['Newer', 'Older']);
  });

  test('returns an empty board for a household with no chores', async () => {
    expect(await getBoardOfShame(HOUSEHOLD_ID)).toEqual([]);
  });
});
