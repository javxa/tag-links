-- Move tags out of links.tags (text[]) into their own table. See docs/decisions/0007.
--
-- A tag has a surrogate id (what links point to), a display name, and a key:
-- the lower-cased name, generated from it and unique. Renaming a tag is a single
-- UPDATE of tags.name; the key follows and no link rows change.

CREATE TABLE tags (
    id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name  text   NOT NULL CHECK (length(name) BETWEEN 1 AND 64 AND name !~ '[\s,]'),
    key   text   GENERATED ALWAYS AS (lower(name)) STORED NOT NULL UNIQUE
);

CREATE TABLE link_tags (
    link_id  uuid   NOT NULL REFERENCES links ON DELETE CASCADE,
    tag_id   bigint NOT NULL REFERENCES tags  ON DELETE CASCADE,
    PRIMARY KEY (link_id, tag_id)
);

CREATE INDEX link_tags_tag_idx ON link_tags (tag_id);

-- Copy existing data.
INSERT INTO tags (name)
SELECT DISTINCT lower(t) FROM links, unnest(tags) AS t
ON CONFLICT (key) DO NOTHING;

INSERT INTO link_tags (link_id, tag_id)
SELECT l.id, tg.id
  FROM links l, unnest(l.tags) AS t
  JOIN tags tg ON tg.key = lower(t)
ON CONFLICT DO NOTHING;

DROP INDEX links_tags_gin;
ALTER TABLE links DROP COLUMN tags;

-- Links with their tag names as an array, the shape the API returns.
CREATE VIEW links_v AS
SELECT l.*,
       ARRAY(SELECT t.name FROM link_tags lt JOIN tags t ON t.id = lt.tag_id
              WHERE lt.link_id = l.id ORDER BY t.key) AS tags
  FROM links l;

-- Replace a link's tags with the given names, creating tags that don't exist yet.
-- Existing tags keep their current name (case), whatever case was passed in.
CREATE FUNCTION set_link_tags(p_link uuid, p_names text[]) RETURNS void
LANGUAGE sql AS $$
    INSERT INTO tags (name) SELECT unnest(p_names) ON CONFLICT (key) DO NOTHING;
    DELETE FROM link_tags WHERE link_id = p_link;
    INSERT INTO link_tags (link_id, tag_id)
    SELECT p_link, id FROM tags WHERE key IN (SELECT lower(unnest(p_names)));
$$;
