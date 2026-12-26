# 0015. Show links instead of tags once filtering stops paying off

- Status: accepted
- Date: 2026-12-26

## Context
Picking a tag often led to just as many new tags as there were links left, so filtering further was
more work than picking the link itself.

## Decision
- When the links left are as many as, or fewer than, the tags that would narrow them, the map shows
  one bubble per link instead of tags. Tags that are selected, hidden (0013) or on every remaining
  link don't count.
- Bubbles look and open as in 0012, named by the link's narrowing tags. For links tagged `A+B+C`,
  `A+C+D` and `A+B+D` that gives `B + C`, `C + D` and `B + D`.
- If two links would get the same name, both show their title instead.
- An icon replaces the name only if its tag is on no other remaining link, so it still tells them apart.
- When every bubble is a link and they fit, the circles are larger so the names are readable.
- The filter matches the bubbles' names while links are shown.

## Consequences
- The last tags of a branch can't be selected from the map, only from the chips in the link list.
- The rule also applies with nothing selected, so a very small collection starts out as links.
- Remaining links that all have the same tags still give no bubbles, except when only one is left.
