const express = require('express');
const { getPool } = require('../db');
const service = require('../services/profileImageService');

const router = express.Router();

router.use(async (request, response, next) => {
  if (!request.session?.userId) {
    return response
      .status(401)
      .json({ message: 'Sign in to manage your profile image.' });
  }
  try {
    const result = await getPool().query('SELECT id FROM users WHERE id = $1', [
      request.session.userId,
    ]);
    if (!result.rows[0])
      return response
        .status(401)
        .json({ message: 'Your session is no longer valid.' });
    response.set('Cache-Control', 'no-store');
    return next();
  } catch {
    return response
      .status(500)
      .json({ message: 'Unable to verify your session.' });
  }
});

router.get('/', async (request, response) => {
  try {
    return response.json({
      imageUrl: await service.getImage(request.session.userId),
    });
  } catch {
    return response
      .status(500)
      .json({ message: 'Unable to load your profile image.' });
  }
});

router.put(
  '/',
  express.raw({ type: () => true, limit: service.MAX_IMAGE_BYTES }),
  async (request, response) => {
    try {
      const contentType = request
        .get('Content-Type')
        ?.split(';')[0]
        .trim()
        .toLowerCase();
      const imageUrl = await service.saveImage(
        request.session.userId,
        request.body,
        contentType,
      );
      return response.json({ imageUrl });
    } catch (error) {
      return response.status(error.status ?? 500).json({
        message: error.status
          ? error.message
          : 'Unable to save your profile image. Your previous image has been kept.',
      });
    }
  },
);

router.delete('/', async (request, response) => {
  try {
    await service.removeImage(request.session.userId);
    return response.status(204).end();
  } catch {
    return response
      .status(500)
      .json({ message: 'Unable to remove your profile image.' });
  }
});

// The raw parser reports oversized bodies through Express's error pipeline.
router.use((error, request, response, next) => {
  if (error.type === 'entity.too.large') {
    return response
      .status(413)
      .json({ message: 'Image must be 2 MiB or smaller.' });
  }
  return next(error);
});

module.exports = router;
