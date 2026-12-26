# 0017. The link list shows tags with their parents

- Status: accepted
- Date: 2026-12-26

## Context
The chips in the link list hid child tags until their parent was selected (0013). A link tagged only
`nam-be` showed just `TSS`, a tag it doesn't have itself, which was confusing.

## Decision
Each chip shows the full path, e.g. `TSS>nam-be`, whatever is selected. A parent gets no chip of its
own when a child's path already includes it. Clicking a chip selects the whole path, as a child can't be
selected without its parents. The map still hides children (0013).

## Consequences
- The list shows what a link is really tagged with, but deep hierarchies make long chips.
- Narrowing by only the parent is done in the map, not from a child's chip.
