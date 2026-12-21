import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, tx } from './db.js';
import { ValidationError, isUuid, normTags, parseLink } from './validate.js';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

app.use(express.json({ limit: '2mb' }));

const COLS = 'id, title, url, tags, created_at AS "createdAt", updated_at AS "updatedAt"';

// Ids of links that have ALL the tag keys in $1.
const HAS_ALL = `SELECT lt.link_id FROM link_tags lt JOIN tags t ON t.id = lt.tag_id
                  WHERE t.key = ANY($1) GROUP BY lt.link_id HAVING count(*) = cardinality($1)`;

// Insert (no id) or update a link and its tags with client c; returns the id, or undefined if not found.
async function writeLink(c, l, id) {
  const { rows } = id
    ? await c.query('UPDATE links SET title = $2, url = $3, updated_at = now() WHERE id = $1 RETURNING id', [id, l.title, l.url])
    : await c.query('INSERT INTO links (title, url) VALUES ($1, $2) RETURNING id', [l.title, l.url]);
  if (!rows.length) return undefined;
  await c.query('SELECT set_link_tags($1, $2)', [rows[0].id, l.tags]);
  return rows[0].id;
}

// Same, in its own transaction; returns the saved row.
const saveLink = (l, id) =>
  tx(async (c) => {
    const savedId = await writeLink(c, l, id);
    return savedId && (await c.query(`SELECT ${COLS} FROM links_v WHERE id = $1`, [savedId])).rows[0];
  });

// --- Health -----------------------------------------------------------------

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok' });
});

// --- Links ------------------------------------------------------------------

// GET /api/links            -> all links
// GET /api/links?tags=a,b   -> links that have ALL of the given tags
app.get('/api/links', async (req, res) => {
  const tags = normTags(req.query.tags ?? '');
  const { rows } = tags.length
    ? await pool.query(`SELECT ${COLS} FROM links_v WHERE id IN (${HAS_ALL}) ORDER BY lower(title)`, [tags])
    : await pool.query(`SELECT ${COLS} FROM links_v ORDER BY lower(title)`);
  res.json(rows);
});

app.get('/api/links/:id', async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const { rows } = await pool.query(`SELECT ${COLS} FROM links_v WHERE id = $1`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Not found' });
  res.json(rows[0]);
});

app.post('/api/links', async (req, res) => {
  const l = parseLink(req.body);
  res.status(201).json(await saveLink(l));
});

app.put('/api/links/:id', async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const l = parseLink(req.body);
  const row = await saveLink(l, req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

app.delete('/api/links/:id', async (req, res) => {
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const { rowCount } = await pool.query('DELETE FROM links WHERE id = $1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

// POST /api/links/import  body: [{ title, url, tags }, ...]  (all or nothing)
app.post('/api/links/import', async (req, res) => {
  if (!Array.isArray(req.body)) throw new ValidationError('Expected an array of links');
  if (req.body.length > 5000) throw new ValidationError('At most 5000 links per import');
  const links = req.body.map((b, i) => {
    try {
      return parseLink(b);
    } catch (e) {
      throw new ValidationError(`Item ${i + 1}: ${e.message}`);
    }
  });
  await tx(async (c) => {
    for (const l of links) await writeLink(c, l);
  });
  res.status(201).json({ imported: links.length });
});

// --- Tags -------------------------------------------------------------------

// GET /api/tags?tags=a,b -> tags co-occurring with the selection, with counts
app.get('/api/tags', async (req, res) => {
  const sel = normTags(req.query.tags ?? '');
  const { rows } = await pool.query(
    `SELECT t.name AS tag, count(*)::int AS count
       FROM link_tags lt JOIN tags t ON t.id = lt.tag_id
      WHERE (cardinality($1::text[]) = 0 OR lt.link_id IN (${HAS_ALL})) AND NOT (t.key = ANY($1))
      GROUP BY t.id
      ORDER BY count DESC, t.key`,
    [sel],
  );
  res.json(rows);
});

// --- Frontend + errors ------------------------------------------------------

app.use(express.static(publicDir));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, _req, res, _next) => {
  if (err instanceof ValidationError) return res.status(400).json({ error: err.message });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

const server = app.listen(PORT, () => console.log(`tag-links listening on :${PORT}`));

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    console.log(`${sig} received, shutting down`);
    server.close(() => pool.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
