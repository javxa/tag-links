# 0011. Selected tags float as small circles inside the centre

- Status: accepted
- Date: 2026-12-22

## Context
A picked tag grew to cover the centre circle, which then showed only the last tag's name in large
text. The owner wants to see every selected tag there, as smaller versions of their map circles.

## Decision
- Each selected tag is drawn in the centre with the same look as in the map (icon, or name on a
  tinted circle), sized to fit the number selected, with the link count below. A picked tag shrinks
  into its place. This replaces the text-only centre described in 0008.
- The centre stays one button that goes back one level; the small circles aren't separate buttons.

## Consequences
- Long names are cut off in the small circles; the breadcrumb and aria-label have them in full.
- To drop a tag from the middle of the selection you still go back through the later ones.
