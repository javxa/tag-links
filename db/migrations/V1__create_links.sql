-- Links with a free-form set of tags.
-- Tags are stored as a text array and indexed with GIN so that
-- "links that have ALL of these tags" (tags @> ARRAY[...]) is fast.

CREATE TABLE links (
    id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    title       text        NOT NULL CHECK (length(title) BETWEEN 1 AND 500),
    url         text        NOT NULL CHECK (url ~* '^https?://' AND length(url) <= 2048),
    tags        text[]      NOT NULL DEFAULT '{}',
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX links_tags_gin ON links USING gin (tags);
CREATE INDEX links_title_idx ON links (lower(title));
