# 0018. Uploaded tag icons are stored as data: URLs

- Status: accepted
- Date: 2026-12-28

## Context
A tag icon had to be an image URL (0008). The owner also wants to paste or upload an image.

## Decision
- The browser crops the image to a 256×256 square (`icon.ts`) and sends it as a `data:` URL in the
  existing `icon` field. It is stored in `tags.icon_url`; migration V5 widens the check to allow
  `data:image/…` up to 500 000 characters. The API accepts PNG, JPEG, WebP and GIF.
- No upload endpoint, file storage or image library. The map, import/export and backups work unchanged.
- The JSON body limit goes from 2 to 50 MB, since an import can carry an image per tag.

## Consequences
- Uploaded icons don't depend on another host, and are part of every export and `pg_dump`.
- Every `GET /api/tags` carries all uploaded icons, usually some 5–20 KB each (more from Safari, which
  makes PNGs). If that gets slow, move the images to their own table and endpoint.
- The original isn't kept, and an animated image becomes a still one. Use a URL for animation.
