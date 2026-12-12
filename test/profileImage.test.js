jest.mock('../server/db', () => ({ getPool: jest.fn() }));

const express = require('express');
const sharp = require('sharp');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { newDb } = require('pg-mem');
const { getPool } = require('../server/db');
const routes = require('../server/routes/profileRoutes');
const service = require('../server/services/profileImageService');

const ownId = '11111111-1111-1111-1111-111111111111';
const otherId = '22222222-2222-2222-2222-222222222222';
let pool;
let server;
let base;
let sessionId;

beforeEach(async () => {
  const db = newDb();
  const { Pool } = db.adapters.createPg();
  pool = new Pool();
  getPool.mockReturnValue(pool);
  await pool.query('CREATE TABLE users (id UUID PRIMARY KEY)');
  await pool.query(
    readFileSync(
      join(__dirname, '../server/migrations/profile-images.sql'),
      'utf8',
    ),
  );
  await pool.query('INSERT INTO users (id) VALUES ($1), ($2)', [
    ownId,
    otherId,
  ]);
  sessionId = ownId;
  const app = express();
  app.use(express.json());
  app.use((request, response, next) => {
    // Test-only session substitute; no such header is trusted in production.
    request.session = { userId: sessionId };
    next();
  });
  app.use('/api/profile', routes);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}/api/profile/me/image`;
});

afterEach(async () => {
  await new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
  await pool.end();
  jest.restoreAllMocks();
});

async function image(format = 'png', background = 'red') {
  return sharp({ create: { width: 8, height: 6, channels: 3, background } })
    .toFormat(format)
    .toBuffer();
}

async function upload(bytes, type = 'image/png') {
  return fetch(base, {
    method: 'PUT',
    headers: { 'Content-Type': type },
    body: bytes,
  });
}

test.each([
  ['png', 'image/png'],
  ['jpeg', 'image/jpeg'],
  ['webp', 'image/webp'],
])('saves and retrieves a decoded %s image', async (format, type) => {
  const response = await upload(await image(format), type);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const saved = await response.json();
  expect(saved.imageUrl).toMatch(/^data:image\/webp;base64,/);
  const decoded = Buffer.from(saved.imageUrl.split(',')[1], 'base64');
  expect((await sharp(decoded).metadata()).format).toBe('webp');
  expect(await (await fetch(base)).json()).toEqual(saved);
});

test('replaces one image and removal restores an empty result', async () => {
  const first = await (await upload(await image())).json();
  const second = await (await upload(await image('png', 'blue'))).json();
  expect(second.imageUrl).not.toBe(first.imageUrl);
  expect((await pool.query('SELECT * FROM profile_images')).rows).toHaveLength(
    1,
  );
  expect((await fetch(base, { method: 'DELETE' })).status).toBe(204);
  expect(await (await fetch(base)).json()).toEqual({ imageUrl: null });
  expect((await fetch(base, { method: 'DELETE' })).status).toBe(204);
});

test('rejects invalid, mismatched and oversized inputs without replacing the saved image', async () => {
  const saved = await (await upload(await image())).json();
  expect((await upload(Buffer.from('not an image'))).status).toBe(400);
  expect((await upload(await image(), 'image/jpeg')).status).toBe(400);
  expect((await upload(await image(), 'image/gif')).status).toBe(415);
  expect((await upload(Buffer.alloc(0))).status).toBe(400);
  expect((await upload(Buffer.alloc(service.MAX_IMAGE_BYTES + 1))).status).toBe(
    413,
  );
  expect(await (await fetch(base)).json()).toEqual(saved);
});

test('re-encodes oversized dimensions within the 512 pixel output bound', async () => {
  const bytes = await sharp({
    create: { width: 1000, height: 600, channels: 3, background: 'green' },
  })
    .png()
    .toBuffer();
  const output = await service.normalizeImage(bytes, 'image/png');
  const metadata = await sharp(output).metadata();
  expect(metadata.width).toBe(512);
  expect(metadata.height).toBeLessThanOrEqual(512);
});

test('rejects truncated images and excessive pixel counts before writing', async () => {
  const png = await image();
  expect((await upload(png.subarray(0, 40))).status).toBe(400);
  const huge = await sharp({
    create: { width: 5001, height: 5000, channels: 3, background: 'red' },
  })
    .png()
    .toBuffer();
  expect((await upload(huge)).status).toBe(400);
  expect((await pool.query('SELECT * FROM profile_images')).rows).toHaveLength(
    0,
  );
});

test('a failed database replacement preserves the previously saved image', async () => {
  const saved = await (await upload(await image())).json();
  const query = pool.query.bind(pool);
  const spy = jest.spyOn(pool, 'query').mockImplementation((sql, values) => {
    if (sql.includes('INSERT INTO profile_images'))
      return Promise.reject(new Error('database unavailable'));
    return query(sql, values);
  });
  expect((await upload(await image('png', 'blue'))).status).toBe(500);
  spy.mockRestore();
  expect(await (await fetch(base)).json()).toEqual(saved);
});

test.each(['GET', 'PUT', 'DELETE'])(
  'rejects signed-out %s requests',
  async (method) => {
    sessionId = null;
    expect((await fetch(base, { method })).status).toBe(401);
  },
);

test('isolates images by session identity and ignores a target user query parameter', async () => {
  sessionId = otherId;
  const other = await (await upload(await image('png', 'blue'))).json();
  sessionId = ownId;
  expect(await (await fetch(base)).json()).toEqual({ imageUrl: null });
  await fetch(`${base}?userId=${otherId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/png' },
    body: await image(),
  });
  await fetch(`${base}?userId=${otherId}`, { method: 'DELETE' });
  sessionId = otherId;
  expect(await (await fetch(base)).json()).toEqual(other);
});

test('rejects a stale session and handles storage failures without exposing details', async () => {
  sessionId = '33333333-3333-3333-3333-333333333333';
  expect((await fetch(base)).status).toBe(401);
  sessionId = ownId;
  jest
    .spyOn(service, 'saveImage')
    .mockRejectedValue(new Error('private database details'));
  const response = await upload(await image());
  expect(response.status).toBe(500);
  expect(JSON.stringify(await response.json())).not.toContain(
    'private database details',
  );
});
