import { readFile } from 'node:fs/promises';
import process from 'node:process';
import pg from 'pg';

const url = URL.parse(process.env.DATABASE_URL ?? '');
if (
  !url ||
  !['postgres:', 'postgresql:'].includes(url.protocol) ||
  !['localhost', '127.0.0.1'].includes(url.hostname) ||
  url.pathname !== '/choremate_acceptance' ||
  url.search ||
  url.hash
) {
  throw new Error(
    'DATABASE_URL must point to a local choremate_acceptance database.',
  );
}

const client = new pg.Client({ connectionString: url.href, ssl: false });
await client.connect();
try {
  const { rowCount } = await client.query(
    "SELECT 1 FROM pg_tables WHERE schemaname = 'public' LIMIT 1",
  );
  if (rowCount)
    throw new Error('Acceptance database setup requires an empty database.');

  const schema = await readFile(
    new URL('../server/schema.sql', import.meta.url),
    'utf8',
  );
  await client.query(schema);
  // Add the deployed authentication and household fields missing from the base schema.
  await client.query(`
    ALTER TABLE households ADD COLUMN invite_code text NOT NULL UNIQUE;
    ALTER TABLE users
      ALTER COLUMN household_id DROP NOT NULL,
      ADD COLUMN household_joined_at timestamptz,
      ADD COLUMN password_hash text NOT NULL;
    CREATE TABLE user_sessions (
      sid varchar PRIMARY KEY,
      sess json NOT NULL,
      expire timestamp(6) NOT NULL
    );
    CREATE INDEX user_sessions_expire_idx ON user_sessions (expire);
  `);

  for (const migration of [
    'google-login',
    'chore-recurrence',
    'weekly-announcements',
  ]) {
    const sql = await readFile(
      new URL(`../server/migrations/${migration}.sql`, import.meta.url),
      'utf8',
    );
    await client.query(sql);
  }
  console.log('Acceptance database ready.');
} finally {
  await client.end();
}
