const sharp = require('sharp');
const { getPool } = require('../db');

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const formats = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function invalidImage(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

async function normalizeImage(bytes, contentType) {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0) {
    throw invalidImage('Choose a JPEG, PNG, or WebP image.');
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw invalidImage('Image must be 2 MiB or smaller.', 413);
  }
  if (!formats[contentType]) {
    throw invalidImage('Choose a JPEG, PNG, or WebP image.', 415);
  }
  try {
    const image = sharp(bytes, {
      limitInputPixels: 25000000,
      failOn: 'warning',
    });
    const metadata = await image.metadata();
    if (metadata.format !== formats[contentType] || (metadata.pages ?? 1) > 1) {
      throw new Error('Unsupported image');
    }
    return await image
      .rotate()
      .resize({
        width: 512,
        height: 512,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    throw invalidImage(
      'The image could not be read. Choose a valid, non-animated JPEG, PNG, or WebP image under 25 megapixels.',
    );
  }
}

async function getImage(userId) {
  const result = await getPool().query(
    'SELECT image_data FROM profile_images WHERE user_id = $1',
    [userId],
  );
  const encoded = result.rows[0]?.image_data;
  return encoded ? `data:image/webp;base64,${encoded}` : null;
}

async function saveImage(userId, bytes, contentType) {
  const normalized = await normalizeImage(bytes, contentType);
  await getPool().query(
    `INSERT INTO profile_images (user_id, image_data)
    VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET image_data = EXCLUDED.image_data`,
    [userId, normalized.toString('base64')],
  );
  return `data:image/webp;base64,${normalized.toString('base64')}`;
}

async function removeImage(userId) {
  await getPool().query('DELETE FROM profile_images WHERE user_id = $1', [
    userId,
  ]);
}

module.exports = {
  MAX_IMAGE_BYTES,
  normalizeImage,
  getImage,
  saveImage,
  removeImage,
};
