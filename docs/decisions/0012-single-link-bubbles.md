# 0012. A tag with one link left opens that link

- Status: accepted (extended by 0015)
- Date: 2026-12-22

## Context
Picking a tag that leaves a single link only led to a dead end where the link still had to be clicked.

## Decision
- A bubble whose count would be 1 is a plain `<a>` to that link (new tab, like the list). It shows
  `↗` instead of the count; both sit in a badge at the circle's top right.
- Its name is what sets the link apart: its tags minus the selected ones and those on every
  remaining link, joined with ` + `, rarest first so the most telling tag survives truncation.
  If no tags are left it shows the link's title (no icon). The title is always in the tooltip.
- A tag with an icon keeps its icon and gets the badge too (0008 had icons without a count).
- If several tags lead to the same single link, only one bubble is drawn, preferring one with an icon.
- Tags that every remaining link has are not drawn, since picking them wouldn't narrow anything.

## Consequences
- Such tags can't be selected from the map any more, only from the chips in the link list.
- If the remaining links all have the same tags, the map has no bubbles; the links are in the list below.
- The filter still matches tag names, not link titles.
