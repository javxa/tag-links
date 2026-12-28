-- Let a tag's icon be an uploaded image, stored in place as a data: URL.
-- See docs/decisions/0018.
ALTER TABLE tags
    DROP CONSTRAINT tags_icon_url_check,
    ADD CONSTRAINT tags_icon_url_check CHECK (
        (icon_url ~* '^https?://' AND length(icon_url) <= 2048)
        OR (icon_url LIKE 'data:image/%' AND length(icon_url) <= 500000)
    );
