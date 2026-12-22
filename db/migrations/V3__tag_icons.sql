-- Optional icon per tag: an http(s) image URL shown as the tag's circle in the map.
-- See docs/decisions/0008.
ALTER TABLE tags
    ADD COLUMN icon_url text CHECK (icon_url ~* '^https?://' AND length(icon_url) <= 2048);
