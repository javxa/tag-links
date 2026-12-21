// Input normalisation and validation shared by all write endpoints.

export class ValidationError extends Error {}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (s) => typeof s === 'string' && UUID_RE.test(s);

export function normTags(input) {
  const list = Array.isArray(input) ? input : String(input ?? '').split(',');
  const tags = list
    .map((t) => String(t).trim().toLowerCase().replace(/\s+/g, '-'))
    .filter(Boolean);
  for (const t of tags) {
    if (t.length > 64) throw new ValidationError(`Tag too long: ${t.slice(0, 20)}…`);
  }
  return [...new Set(tags)];
}

export function normUrl(input) {
  let url = String(input ?? '').trim();
  if (!url) throw new ValidationError('URL is required');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'https://' + url;
  let parsed;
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

export function parseLink(body) {
  const title = String(body?.title ?? '').trim();
  if (!title) throw new ValidationError('Title is required');
  if (title.length > 500) throw new ValidationError('Title is too long');
  return { title, url: normUrl(body?.url), tags: normTags(body?.tags) };
}
