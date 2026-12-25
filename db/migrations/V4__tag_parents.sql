-- Optional parent per tag. A link counts as tagged with the parents of its tags, all the way up.
-- See docs/decisions/0013.
ALTER TABLE tags ADD COLUMN parent_id bigint REFERENCES tags ON DELETE SET NULL;

-- Refuse a parent that is the tag itself or one of its descendants.
CREATE FUNCTION check_tag_parent() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (
        WITH RECURSIVE up(id) AS (
            SELECT NEW.parent_id
            UNION
            SELECT t.parent_id FROM up JOIN tags t ON t.id = up.id
        ) SELECT 1 FROM up WHERE id = NEW.id
    ) THEN
        RAISE EXCEPTION 'Tag "%" cannot be placed under itself or one of its own children', NEW.name
            USING ERRCODE = 'TL001';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER tags_parent_check BEFORE UPDATE OF parent_id ON tags
    FOR EACH ROW EXECUTE FUNCTION check_tag_parent();

-- link_tags plus the inherited rows: every ancestor of a link's tags.
CREATE VIEW link_tags_all AS
WITH RECURSIVE a(link_id, tag_id) AS (
    SELECT link_id, tag_id FROM link_tags
    UNION
    SELECT a.link_id, t.parent_id FROM a JOIN tags t ON t.id = a.tag_id WHERE t.parent_id IS NOT NULL
)
SELECT link_id, tag_id FROM a;

-- tags = set on the link itself, all_tags = including inherited ones.
CREATE OR REPLACE VIEW links_v AS
SELECT l.*,
       ARRAY(SELECT t.name FROM link_tags lt JOIN tags t ON t.id = lt.tag_id
              WHERE lt.link_id = l.id ORDER BY t.key) AS tags,
       coalesce(a.names, '{}') AS all_tags
  FROM links l
  LEFT JOIN (SELECT lt.link_id, array_agg(t.name ORDER BY t.key) AS names
               FROM link_tags_all lt JOIN tags t ON t.id = lt.tag_id
              GROUP BY lt.link_id) a ON a.link_id = l.id;
