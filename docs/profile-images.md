# Profile images

Related issue: #179.

## Database setup

Apply `server/migrations/profile-images.sql` to an existing development database
before using this feature. Fresh installations include the table in
`server/schema.sql`. The application does not apply migrations automatically.

One base64-encoded WebP image is stored in PostgreSQL per user, referenced by
`profile_images.user_id`.
Replacing the image updates the same row; removing the account cascades to its
image. This uses durable database storage rather than an App Service filesystem
or a separate object-storage account. Include this table in database backup and
capacity planning.

## API

All routes use the current session; no target user ID is accepted.

- `GET /api/profile/me/image` returns `{ imageUrl: null }` or a WebP data URL.
- `PUT /api/profile/me/image` accepts the file bytes as the request body with
  `Content-Type: image/jpeg`, `image/png`, or `image/webp`. It returns the saved
  image URL. Do not send multipart or JSON.
- `DELETE /api/profile/me/image` removes the image and returns 204.

The input limit is **2 MiB (2,097,152 bytes)** and 25 million decoded pixels.
Sharp checks the actual format, fully decodes the input, rejects animated
images, applies orientation, and resizes inside 512 × 512 without enlarging.
Images are re-encoded as WebP without retaining source metadata. Invalid uploads
are rejected before any database update, preserving the prior image.

Unsigned sessions return 401; invalid images return 400 or 415; oversized
requests return 413. Image responses use `Cache-Control: no-store`.

## Verification

Backend tests use generated real JPEG/PNG/WebP images and an in-memory database.
HTTP tests simulate session identity; they do not validate production session
cookies. Frontend tests mock the image API. Live PostgreSQL migration, deployed
cookie behavior, image layout, and actual file-picker behavior still require
manual verification. No migration is applied by the automated checks.
