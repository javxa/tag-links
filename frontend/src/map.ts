// What the map shows and where: pure functions, no DOM. Tested in map.test.ts.

/** `tags` are set on the link itself, `allTags` also has their parents. */
export type Link = { id: string; title: string; url: string; tags: string[]; allTags: string[] };
export type Tag = { tag: string; count: number; icon: string | null; parent: string | null };
export type TagsByName = ReadonlyMap<string, Tag>;

/** Either a tag to narrow by, or a link to open. */
export type TagBubble = { kind: 'tag'; tag: string; count: number };
export type LinkBubble = {
  kind: 'link';
  link: Link;
  name: string;
  /** The tag that led to this link, if any. Its icon replaces the name. */
  tag?: string;
};
export type Bubble = TagBubble | LinkBubble;

/** Resolve a hand-typed selection: match tags in any case, drop unknown, repeated and hidden ones. */
export function resolveSelection(names: string[], tags: TagsByName): string[] {
  const byKey = new Map([...tags.keys()].map((name) => [name.toLowerCase(), name]));
  const selected: string[] = [];
  for (const name of names) {
    const tag = byKey.get(name.toLowerCase());
    if (tag && !selected.includes(tag) && isVisible(tag, selected, tags)) selected.push(tag);
  }
  return selected;
}

/** A tag with a parent only shows once that parent is selected. */
export function isVisible(tag: string, selected: string[], tags: TagsByName): boolean {
  const parent = tags.get(tag)?.parent;
  return !parent || selected.includes(parent);
}

/** A tag with its ancestors, topmost first. */
export function getTagPath(tag: string, tags: TagsByName): string[] {
  const parent = tags.get(tag)?.parent;
  return parent ? [...getTagPath(parent, tags), tag] : [tag];
}

/** Paths of a link's tags, without tags that another path already includes as a parent. */
export function getLinkPaths(link: Link, tags: TagsByName): string[][] {
  const parents = link.allTags.map((tag) => tags.get(tag)?.parent);
  return link.allTags.filter((tag) => !parents.includes(tag)).map((tag) => getTagPath(tag, tags));
}

/** The bubbles around the centre. `links` are the links that match the selection. */
export function getBubbles(links: Link[], selected: string[], query: string, tags: TagsByName): Bubble[] {
  const linksByTag = new Map<string, Link[]>();
  for (const link of links) {
    for (const tag of link.allTags) {
      if (selected.includes(tag) || !isVisible(tag, selected, tags)) continue;
      linksByTag.set(tag, [...(linksByTag.get(tag) ?? []), link]);
    }
  }
  const count = (tag: string) => linksByTag.get(tag)?.length ?? 0;
  // A tag on every remaining link doesn't narrow anything.
  const narrows = (tag: string) => count(tag) > 0 && count(tag) < links.length;
  const hasIcon = (tag: string) => !!tags.get(tag)?.icon;
  const q = query.trim().toLowerCase();
  const matches = (name: string) => name.toLowerCase().includes(q);

  // A link's name is its narrowing tags, rarest first, or its title if that is empty or not unique.
  const tagNames = new Map(
    links.map((link) => {
      const narrowing = link.allTags.filter(narrows);
      narrowing.sort((a, b) => count(a) - count(b) || a.localeCompare(b));
      return [link, narrowing.join(' + ')];
    }),
  );
  const nameOf = (link: Link) => {
    const name = tagNames.get(link);
    const isUnique = [...tagNames.values()].filter((other) => other === name).length === 1;
    return name && isUnique ? name : link.title;
  };

  // With at least as many narrowing tags as links, filtering is pointless: show the links instead.
  const narrowingTags = [...linksByTag.keys()].filter(narrows);
  if (links.length === 1 || narrowingTags.length >= links.length) {
    return links
      .map((link): LinkBubble => {
        // An icon replaces the name only if its tag is on no other link.
        const tag = link.allTags.find((t) => narrows(t) && count(t) === 1 && hasIcon(t));
        return { kind: 'link', link, name: nameOf(link), tag };
      })
      .filter((bubble) => matches(bubble.name))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // Keep a tag that doesn't narrow if it is the parent of others: selecting it reveals them.
  const parents = new Set(links.flatMap((link) => link.allTags.map((tag) => tags.get(tag)?.parent)));
  const candidates = [...linksByTag.keys()]
    .filter((tag) => (narrows(tag) || parents.has(tag)) && matches(tag))
    .sort((a, b) => count(b) - count(a) || a.localeCompare(b));

  // Several tags can lead to the same single link: keep one bubble for it, preferably one with an icon.
  const onlyLink = (tag: string) => (count(tag) === 1 ? linksByTag.get(tag)![0] : undefined);
  const tagForLink = new Map<Link, string>();
  for (const tag of candidates) {
    const link = onlyLink(tag);
    if (!link) continue;
    const current = tagForLink.get(link);
    if (!current || (!hasIcon(current) && hasIcon(tag))) tagForLink.set(link, tag);
  }
  return candidates.flatMap((tag): Bubble[] => {
    const link = onlyLink(tag);
    if (!link) return [{ kind: 'tag', tag, count: count(tag) }];
    return tagForLink.get(link) === tag ? [{ kind: 'link', link, name: nameOf(link), tag }] : [];
  });
}

const GAP = 10;
const TOP = -Math.PI / 2;
const clamp = (min: number, value: number, max: number) => Math.max(min, Math.min(max, value));

type Ring = { radius: number; capacity: number; offset: number };
export type Layout = {
  width: number;
  centerSize: number;
  bubbleSize: number;
  rings: Ring[];
  capacity: number;
};

/** The rings of bubbles that fit around the centre of a square map. `roomy` gives larger bubbles. */
export function getLayout(width: number, roomy = false): Layout {
  const centerSize = clamp(96, width * 0.3, 200);
  const bubbleSize = roomy ? width * 0.21 : clamp(54, width * 0.13, 92);
  const rings: Ring[] = [];
  let radius = centerSize / 2 + bubbleSize / 2 + 14;
  while (radius + bubbleSize / 2 <= width / 2 + 1) {
    const capacity = Math.floor((2 * Math.PI * radius) / (bubbleSize + GAP));
    // Every other ring starts half a step in, so bubbles don't line up.
    rings.push({ radius, capacity, offset: rings.length % 2 ? Math.PI / capacity : 0 });
    radius += bubbleSize + GAP;
  }
  const capacity = rings.reduce((sum, ring) => sum + ring.capacity, 0);
  return { width, centerSize, bubbleSize, rings, capacity };
}

/** Larger bubbles when all of them are links and they fit, so the names are readable. */
export function chooseLayout(width: number, bubbles: Bubble[]): Layout {
  const roomy = getLayout(width, true);
  const fits = bubbles.every((bubble) => bubble.kind === 'link') && bubbles.length <= roomy.capacity;
  return fits ? roomy : getLayout(width);
}

/** Centre points for `count` bubbles, filling the inner ring first. */
export function getPositions({ width, rings }: Layout, count: number): { x: number; y: number }[] {
  const positions: { x: number; y: number }[] = [];
  for (const { radius, capacity, offset } of rings) {
    const inRing = Math.min(capacity, count - positions.length);
    for (let i = 0; i < inRing; i++) {
      const angle = TOP + offset + (i * 2 * Math.PI) / inRing;
      positions.push({ x: width / 2 + radius * Math.cos(angle), y: width / 2 + radius * Math.sin(angle) });
    }
  }
  return positions;
}

/** Place of the selected tag `index` of `count` inside the centre circle, from the circle's top left. */
export function getDock(index: number, count: number, centerSize: number) {
  const outer = centerSize * 0.37;
  const sin = Math.sin(Math.PI / count);
  // The largest circles that fit side by side in a circle of radius `outer`.
  const size = count > 1 ? (2 * outer * sin) / (1 + sin) - 2 : centerSize * 0.56;
  const radius = count > 1 ? outer - size / 2 : 0;
  // Two circles sit side by side, more start from the top.
  const angle = (count === 2 ? 2 * TOP : TOP) + (index * 2 * Math.PI) / count;
  return {
    x: centerSize / 2 + radius * Math.cos(angle),
    y: centerSize * 0.45 + radius * Math.sin(angle),
    size,
    fontSize: clamp(9, size * 0.17, 15),
  };
}
