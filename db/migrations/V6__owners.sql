-- Every link and tag belongs to the user with this email address, in lower case.
-- See docs/decisions/0019. ${owner} is OWNER_EMAIL from .env; it gets the rows that already exist.
ALTER TABLE links ADD COLUMN owner text NOT NULL DEFAULT lower('${owner}') CHECK (owner <> '');
ALTER TABLE tags  ADD COLUMN owner text NOT NULL DEFAULT lower('${owner}') CHECK (owner <> '');
ALTER TABLE links ALTER COLUMN owner DROP DEFAULT;
ALTER TABLE tags  ALTER COLUMN owner DROP DEFAULT;

-- Two users can each have a tag with the same name.
ALTER TABLE tags DROP CONSTRAINT tags_key_key, ADD UNIQUE (owner, key);

-- The same view as in V4, made again so that l.* includes the owner.
DROP VIEW links_v;
CREATE VIEW links_v AS
SELECT l.*,
       ARRAY(SELECT t.name FROM link_tags lt JOIN tags t ON t.id = lt.tag_id
              WHERE lt.link_id = l.id ORDER BY t.key) AS tags,
       coalesce(a.names, '{}') AS all_tags
  FROM links l
  LEFT JOIN (SELECT lt.link_id, array_agg(t.name ORDER BY t.key) AS names
               FROM link_tags_all lt JOIN tags t ON t.id = lt.tag_id
              GROUP BY lt.link_id) a ON a.link_id = l.id;

-- As in V2, but with the tags of the link's owner.
CREATE OR REPLACE FUNCTION set_link_tags(p_link uuid, p_names text[]) RETURNS void
LANGUAGE sql AS $$
    INSERT INTO tags (owner, name)
    SELECT l.owner, n FROM links l, unnest(p_names) AS n WHERE l.id = p_link
    ON CONFLICT (owner, key) DO NOTHING;
    DELETE FROM link_tags WHERE link_id = p_link;
    INSERT INTO link_tags (link_id, tag_id)
    SELECT l.id, t.id FROM links l JOIN tags t ON t.owner = l.owner
     WHERE l.id = p_link AND t.key IN (SELECT lower(unnest(p_names)));
$$;
