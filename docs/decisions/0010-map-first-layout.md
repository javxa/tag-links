# 0010. Map fills the first screen, lists below, no header

- Status: accepted
- Date: 2026-12-22

## Context
The owner wants the tag map centred on screen at launch, the Links and Tags lists reached by
scrolling down, and no header.

## Decision
- The map section is one viewport high (`100svh`) with the map centred; the Links / Tags tabs sit
  below it in a single column. This replaces the two-column layout mentioned in 0008.
- The tag filter lived in the header. It stays, but is invisible until used: `/` or the "+N" bubble
  shows it at the top of the screen, and it hides again when empty and unfocused (CSS only).
- The breadcrumb only shows once a tag is selected.

## Consequences
- Picking a tag and reading its links now takes a scroll.
- On a touch device the filter can only be opened from the "+N" bubble. If that becomes a nuisance,
  add a visible filter control.
