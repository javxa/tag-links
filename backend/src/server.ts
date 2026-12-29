import express from 'express';
import type { ErrorRequestHandler } from 'express';
import path from 'node:path';
import type { PoolClient } from 'pg';
import { pool, tx } from './db.ts';
import { ValidationError, isUuid, normTags, parseLink, parseTag } from './validate.ts';
import type { LinkInput } from './validate.ts';

const app = express();
const PORT = Number(process.env.PORT || 3000);
// The built frontend, copied here by the Dockerfile.
const publicDir = path.join(import.meta.dirname, '..', 'public');

// Roomy, because an import can carry an uploaded image per tag.
app.use(express.json({ limit: '50mb' }));

const COLS = 'id, title, url, tags, all_tags AS "allTags", created_at AS "createdAt", updated_at AS "updatedAt"';

// Ids of links that have ALL the tag keys in $1, inherited parent tags included.
const HAS_ALL = `SELECT lt.link_id FROM link_tags_all lt JOIN tags t ON t.id = lt.tag_id
                  WHERE t.key = ANY($1) GROUP BY lt.link_id HAVING count(*) = cardinality($1)`;

// Insert (no id) or update one of owner's links and its tags with client c; returns the id, or undefined if not found.
async function writeLink(c: PoolClient, owner: string, l: LinkInput, id?: string): Promise<string | undefined> {
  const { rows } = id
    ? await c.query('UPDATE links SET title = $2, url = $3, updated_at = now() WHERE id = $1 AND owner = $4 RETURNING id', [id, l.title, l.url, owner])
    : await c.query('INSERT INTO links (title, url, owner) VALUES ($1, $2, $3) RETURNING id', [l.title, l.url, owner]);
  if (!rows.length) return undefined;
  await c.query('SELECT set_link_tags($1, $2)', [rows[0].id, l.tags]);
  return rows[0].id;
}

// Same, in its own transaction; returns the saved row.
const saveLink = (owner: string, l: LinkInput, id?: string) =>
  tx(async (c) => {
    const savedId = await writeLink(c, owner, l, id);
    return savedId && (await c.query(`SELECT ${COLS} FROM links_v WHERE id = $1`, [savedId])).rows[0];
  });

// Put a tag under a parent (null = none), creating the parent if it doesn't exist yet.
async function setParent(c: PoolClient, owner: string, name: string, parent: string | null) {
  if (parent) await c.query('INSERT INTO tags (owner, name) VALUES ($1, $2) ON CONFLICT (owner, key) DO NOTHING', [owner, parent]);
  await c.query(
    `UPDATE tags SET parent_id = (SELECT id FROM tags WHERE owner = $1 AND key = lower($3))
      WHERE owner = $1 AND key = lower($2)`,
    [owner, name, parent],
  );
}

// --- Pages ------------------------------------------------------------------

// The UI keeps the selected tags in the path (/TSS/clinical-module), so every page a browser opens is the UI.
// This comes before the API because "api" can be a tag too; fetch and curl don't ask for HTML and pass through.
app.get('/*path', (req, res, next) => {
  if (req.accepts(['json', 'html']) !== 'html') return next();
  res.vary('Accept').sendFile('index.html', { root: publicDir });
});

// --- Health -----------------------------------------------------------------

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok' });
});

// --- User -------------------------------------------------------------------

// oauth2-proxy sets this header after sign-in and drops any the browser sends (docs/decisions/0019).
// Everything below only touches the links and tags of res.locals.owner.
app.use('/api', (req, res, next) => {
  const email = req.get('x-forwarded-email');
  if (!email) return res.status(401).json({ error: 'Not signed in' });
  res.locals.owner = email.toLowerCase();
  next();
});

app.get('/api/me', (_req, res) => {
  res.json({ email: res.locals.owner });
});

// --- Links ------------------------------------------------------------------

// GET /api/links            -> all links
// GET /api/links?tags=a,b   -> links that have ALL of the given tags
app.get('/api/links', async (req, res) => {
  const tags = normTags(req.query.tags ?? '');
  const { rows } = tags.length
    ? await pool.query(`SELECT ${COLS} FROM links_v WHERE owner = $2 AND id IN (${HAS_ALL}) ORDER BY lower(title)`, [tags, res.locals.owner])
    : await pool.query(`SELECT ${COLS} FROM links_v WHERE owner = $1 ORDER BY lower(title)`, [res.locals.owner]);
  res.json(rows);
});

app.get('/api/links/:id', async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const { rows } = await pool.query(`SELECT ${COLS} FROM links_v WHERE id = $1 AND owner = $2`, [req.params.id, res.locals.owner]);
  if (!rows.length) return res.status(404).json({ error: 'Not found' });
  res.json(rows[0]);
});

app.post('/api/links', async (req, res) => {
  const l = parseLink(req.body);
  res.status(201).json(await saveLink(res.locals.owner, l));
});

app.put('/api/links/:id', async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const l = parseLink(req.body);
  const row = await saveLink(res.locals.owner, l, req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

app.delete('/api/links/:id', async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const { rowCount } = await pool.query('DELETE FROM links WHERE id = $1 AND owner = $2', [req.params.id, res.locals.owner]);
  if (!rowCount) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

// POST /api/links/import  body: { links: [{ title, url, tags }], tags: [{ name, icon, parent }] }  (all or nothing)
// Links are always added. Tags that already exist keep their name, and their icon and parent unless the file has one.
app.post('/api/links/import', async (req, res) => {
  const { owner } = res.locals;
  const { links, tags = [] } = req.body ?? {};
  if (!Array.isArray(links) || !Array.isArray(tags)) throw new ValidationError('Expected { "links": [...], "tags": [...] }');
  if (links.length > 5000 || tags.length > 5000) throw new ValidationError('At most 5000 links and 5000 tags per import');
  const parseAll = <T>(items: unknown[], what: string, parse: (item: unknown) => T) =>
    items.map((b, i) => {
      try {
        return parse(b);
      } catch (e) {
        throw new ValidationError(`${what} ${i + 1}: ${(e as Error).message}`);
      }
    });
  const newTags = parseAll(tags, 'Tag', parseTag);
  const newLinks = parseAll(links, 'Link', parseLink);
  await tx(async (c) => {
    for (const t of newTags) {
      await c.query(
        `INSERT INTO tags (name, icon_url, owner) VALUES ($1, $2, $3)
         ON CONFLICT (owner, key) DO UPDATE SET icon_url = coalesce(excluded.icon_url, tags.icon_url)`,
        [t.name, t.icon, owner],
      );
    }
    for (const t of newTags) if (t.parent) await setParent(c, owner, t.name, t.parent);
    for (const l of newLinks) await writeLink(c, owner, l);
  });
  res.status(201).json({ imported: newLinks.length });
});

// --- Tags -------------------------------------------------------------------

// GET /api/tags          -> all tags in use, with counts, icons and parents
// GET /api/tags?tags=a,b -> tags co-occurring with the selection
app.get('/api/tags', async (req, res) => {
  const sel = normTags(req.query.tags ?? '');
  const { rows } = await pool.query(
    `SELECT t.name AS tag, count(*)::int AS count, t.icon_url AS icon, p.name AS parent
       FROM link_tags_all lt JOIN tags t ON t.id = lt.tag_id LEFT JOIN tags p ON p.id = t.parent_id
      WHERE t.owner = $2 AND (cardinality($1::text[]) = 0 OR lt.link_id IN (${HAS_ALL})) AND NOT (t.key = ANY($1))
      GROUP BY t.id, p.id
      ORDER BY count DESC, t.key`,
    [sel, res.locals.owner],
  );
  res.json(rows);
});

// PUT /api/tags/:key  body: { name, icon, parent }  -> rename a tag, set its icon and parent tag (empty clears them)
app.put('/api/tags/:key', async (req, res) => {
  const { owner } = res.locals;
  const { name, icon, parent } = parseTag(req.body);
  try {
    const found = await tx(async (c) => {
      const { rowCount } = await c.query(
        'UPDATE tags SET name = $2, icon_url = $3 WHERE key = lower($1) AND owner = $4',
        [req.params.key, name, icon, owner],
      );
      if (rowCount) await setParent(c, owner, name, parent);
      return rowCount;
    });
    if (!found) return res.status(404).json({ error: 'Not found' });
    res.json({ tag: name, icon, parent });
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return res.status(409).json({ error: `A tag named "${name}" already exists` });
    throw e;
  }
});

// --- Frontend + errors ------------------------------------------------------

app.use(express.static(publicDir));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ValidationError) return res.status(400).json({ error: err.message });
  if (err?.code === 'TL001') return res.status(400).json({ error: err.message }); // parent loop, see V4
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};
app.use(onError);

const server = app.listen(PORT, () => console.log(`tag-links listening on :${PORT}`));

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    console.log(`${sig} received, shutting down`);
    server.close(() => pool.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
