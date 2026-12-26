import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseLayout, getBubbles, getLayout, getLinkPaths, getPositions, resolveSelection } from './map.ts';
import type { Link, Tag } from './map.ts';

const link = (title: string, ...allTags: string[]): Link => ({
  id: title,
  title,
  url: `https://example.com/${title}`,
  tags: allTags,
  allTags,
});
const tagMap = (...tags: (Partial<Tag> & { tag: string })[]) =>
  new Map(tags.map((t) => [t.tag, { count: 0, icon: null, parent: null, ...t }]));

/** The bubbles as short strings: `tag×count` or `→name`. */
const show = (links: Link[], selected: string[] = [], query = '', tags = tagMap()) =>
  getBubbles(links, selected, query, tags).map((b) =>
    b.kind === 'tag' ? `${b.tag}×${b.count}` : `→${b.name}`,
  );

test('shows tags by use, and leaves out those on every link', () => {
  const links = [
    link('1', 'all', 'a'),
    link('2', 'all', 'a'),
    link('3', 'all', 'a', 'b'),
    link('4', 'all', 'b'),
  ];
  assert.deepEqual(show(links), ['a×3', 'b×2']);
  assert.deepEqual(show(links, [], 'B'), ['b×2']);
});

test('a tag with one link left opens that link, once', () => {
  const links = [link('1', 'a'), link('2', 'a'), link('3', 'b', 'c'), link('4'), link('5')];
  assert.deepEqual(show(links), ['a×2', '→b + c']);
  const [, bubble] = getBubbles(links, [], '', tagMap({ tag: 'c', icon: 'https://x/c.png' }));
  assert.equal(bubble.tag, 'c');
});

test('shows links once there are as many narrowing tags as links (0015)', () => {
  const links = [link('1', 'a', 'b', 'c'), link('2', 'a', 'c', 'd'), link('3', 'a', 'b', 'd')];
  assert.deepEqual(show(links, ['a']), ['→b + c', '→b + d', '→c + d']);
});

test('links that would get the same name show their title', () => {
  const links = [link('One', 'a', 'b'), link('Two', 'a', 'b'), link('Three', 'c')];
  assert.deepEqual(show(links), ['→c', '→One', '→Two']);
});

test('a child tag is hidden until its parent is selected', () => {
  const tags = tagMap({ tag: 'p' }, { tag: 'x', parent: 'p' }, { tag: 'y', parent: 'p' });
  const links = [link('1', 'p', 'x'), link('2', 'p', 'x'), link('3', 'p', 'y'), link('4', 'p', 'y')];
  assert.deepEqual(show(links, [], '', tags), ['p×4']);
  assert.deepEqual(show(links, ['p'], '', tags), ['x×2', 'y×2']);
});

test('a link shows its tags with their parents, each parent only once', () => {
  const tags = tagMap({ tag: 'p' }, { tag: 'x', parent: 'p' }, { tag: 'y', parent: 'x' }, { tag: 'other' });
  assert.deepEqual(getLinkPaths(link('1', 'other', 'p', 'x', 'y'), tags), [['other'], ['p', 'x', 'y']]);
  assert.deepEqual(getLinkPaths(link('2', 'p'), tags), [['p']]);
});

test('resolves a selection typed into the URL', () => {
  const tags = tagMap({ tag: 'TSS' }, { tag: 'child', parent: 'TSS' });
  assert.deepEqual(resolveSelection(['tss', 'CHILD', 'tss', 'nope'], tags), ['TSS', 'child']);
  assert.deepEqual(resolveSelection(['child'], tags), []);
});

test('bubbles stay inside the map and do not overlap', () => {
  for (const width of [300, 600, 680]) {
    for (const layout of [getLayout(width), getLayout(width, true)]) {
      const positions = getPositions(layout, layout.capacity);
      assert.equal(positions.length, layout.capacity);
      const r = layout.bubbleSize / 2;
      positions.forEach((p, i) => {
        assert.ok(p.x - r >= -1 && p.x + r <= width + 1 && p.y - r >= -1 && p.y + r <= width + 1);
        for (const other of positions.slice(i + 1)) {
          assert.ok(Math.hypot(p.x - other.x, p.y - other.y) >= 2 * r);
        }
      });
    }
  }
});

test('uses larger bubbles only when all are links', () => {
  const links = getBubbles([link('1', 'a')], [], '', tagMap());
  assert.ok(
    chooseLayout(600, links).bubbleSize > chooseLayout(600, [{ kind: 'tag', tag: 'a', count: 2 }]).bubbleSize,
  );
});
