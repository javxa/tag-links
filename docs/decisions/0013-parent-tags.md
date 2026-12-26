# 0013. Parent tags hide their children, and links inherit them

- Status: accepted (chips in the link list replaced by 0017)
- Date: 2026-12-25

## Context
Tool tags like `github` and `grafana` are shared by several projects, so selecting one mixed links
from all of them. The owner wants to group tags by project (e.g. `nam-be` and `imss` under `TSS`),
reusing tags instead of adding a separate project concept.

## Decision
- Migration V4 adds `tags.parent_id` (nullable, one parent per tag, any depth). A trigger refuses
  loops with error code `TL001`, which the API returns as a 400.
- A link counts as tagged with every ancestor of its tags. This is derived in the view
  `link_tags_all`, never stored, so moving a tag to another parent moves its links too. `links_v` has
  both `tags` (set on the link) and `all_tags` (with ancestors, `allTags` in the API). `?tags=`
  filters and tag counts use the inherited set.
- In the map and on the chips in the link list, a tag with a parent only shows while that parent is
  selected. The Tags tab, the link form and its suggestions show every tag, as they are for editing.
- A parent is drawn even if every remaining link has it (an exception to 0012), as picking it reveals
  its children.
- The parent is a dropdown per tag in the Tags tab. "New tag…" creates one, since a project tag may
  not be on any link itself.
- Import and export carry `parent` by name. An import never clears a parent (as for icons, 0009).

## Consequences
- `github` stays without a parent: selecting it offers the projects, and selecting one of those then
  offers its repos.
- With only `github` selected, the link list below the map still lists links from all projects.
- A tag can't belong to two projects. If that is needed, `parent_id` becomes a join table.
- Hiding is done in the UI only; `GET /api/tags` returns all tags with their `parent`.
