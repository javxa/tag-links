// Input normalisation and validation shared by all write endpoints.

export class ValidationError extends Error {}

export type LinkInput = { title: string; url: string; tags: string[] };
export type TagInput = { name: string; icon: string | null; parent: string | null };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (s: string) => UUID_RE.test(s);

export function normTags(input: unknown): string[] {
  const list = Array.isArray(input) ? input : String(input ?? '').split(',');
  const tags = list
    .map((t) => String(t).trim().toLowerCase().replace(/\s+/g, '-'))
    .filter(Boolean);
  for (const t of tags) {
    if (t.length > 64) throw new ValidationError(`Tag too long: ${t.slice(0, 20)}…`);
  }
  return [...new Set(tags)];
}

// A tag's display name when renaming: like normTags but keeps its case (the DB key is lower(name)).
export function normTagName(input: unknown): string {
  const name = String(input ?? '').trim().replace(/\s+/g, '-');
  if (!name) throw new ValidationError('Tag name is required');
  if (name.includes(',')) throw new ValidationError('Tag names cannot contain commas');
  if (name.length > 64) throw new ValidationError('Tag name is too long');
  return name;
}

export function normUrl(input: unknown): string {
  let url = String(input ?? '').trim();
  if (!url) throw new ValidationError('URL is required');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'https://' + url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new ValidationError(`Invalid URL: ${url}`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new ValidationError('Only http:// and https:// URLs are allowed');
  }
  if (url.length > 2048) throw new ValidationError('URL is too long');
  return url;
}

// A tag's icon: an image URL, or an uploaded image as a data: URL (the UI scales those down first).
export function normIcon(input: unknown): string {
  const icon = String(input ?? '').trim();
  if (!/^data:/i.test(icon)) return normUrl(icon);
  if (icon.length > 500_000) throw new ValidationError('Icon image is too large');
  if (!/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/]+=*$/i.test(icon)) {
    throw new ValidationError('Icon must be a PNG, JPEG, WebP or GIF image');
  }
  return icon;
}

export function parseLink(body: any): LinkInput {
  const title = String(body?.title ?? '').trim();
  if (!title) throw new ValidationError('Title is required');
  if (title.length > 500) throw new ValidationError('Title is too long');
  return { title, url: normUrl(body?.url), tags: normTags(body?.tags) };
}

// A tag's name, icon and parent tag name; an empty or missing icon or parent becomes null.
export function parseTag(body: any): TagInput {
  const opt = (v: unknown, norm: (v: unknown) => string) => (String(v ?? '').trim() ? norm(v) : null);
  return { name: normTagName(body?.name), icon: opt(body?.icon, normIcon), parent: opt(body?.parent, normTagName) };
}
