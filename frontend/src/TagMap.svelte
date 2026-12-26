<script lang="ts">
  import { prefersReducedMotion } from 'svelte/motion';
  import { chooseLayout, getBubbles, getDock, getPositions } from './map.ts';
  import type { Bubble, LinkBubble } from './map.ts';
  import { app, plural } from './state.svelte.ts';

  const PICK_MS = 380; // just under the CSS transition of .circle

  let width = $state(0); // 0 until the browser has measured the stage
  let stage: HTMLElement;
  let filter: HTMLInputElement;
  /** The tag on its way into the centre. The selection changes when it gets there. */
  let picking = $state<string | null>(null);

  const bubbles = $derived(getBubbles(app.matching, app.selected, app.query, app.tagsByName));
  const layout = $derived(chooseLayout(width, bubbles));
  // When they don't all fit, the last place is for the "+n" bubble.
  const shown = $derived(bubbles.length > layout.capacity ? bubbles.slice(0, layout.capacity - 1) : bubbles);
  const hidden = $derived(bubbles.length - shown.length);
  const positions = $derived(getPositions(layout, shown.length + (hidden ? 1 : 0)));
  const moreStyle = $derived.by(() => {
    const { x, y } = positions[shown.length] ?? { x: 0, y: 0 };
    return place(x, y, layout.bubbleSize, 13);
  });
  const maxCount = $derived(Math.max(1, ...shown.map(countOf)));
  /** The tags inside the centre, counting the one on its way there. */
  const docked = $derived(picking ? [...app.selected, picking] : app.selected);

  const hint = $derived.by(() => {
    if (!app.ready) return '';
    if (app.loadError) return app.loadError;
    if (!app.links.length) return 'No links yet: scroll down and add one to start the map.';
    if (!bubbles.length && app.query) return 'Nothing matches the filter.';
    if (!bubbles.length) return 'No further tags to narrow by. The links below are the end of this branch.';
    if (app.selected.length) return 'Click the centre or press Esc to go back. Scroll down for the links.';
    return 'Click a tag to zoom in, or press / to filter. Scroll down for links and tags.';
  });

  function countOf(bubble: Bubble) {
    return bubble.kind === 'tag' ? bubble.count : 1;
  }

  // Includes the selection, so a new selection gets new bubbles that fly out from the centre.
  function keyOf(bubble: Bubble) {
    return JSON.stringify([app.selected, bubble.kind === 'tag' ? bubble.tag : bubble.link.id]);
  }

  const iconOf = (tag?: string) => (tag && app.tagsByName.get(tag)?.icon) || null;

  /** A tag's look: its icon, or a circle tinted by `percent`. */
  function look(tag: string | undefined, percent: number) {
    const icon = iconOf(tag);
    return icon
      ? `background-image: url(${JSON.stringify(icon)})`
      : `background: color-mix(in srgb, var(--acc) ${percent}%, var(--card))`;
  }

  const place = (x: number, y: number, size: number, fontSize: number) =>
    `--x: ${x}px; --y: ${y}px; --size: ${size}px; font-size: ${fontSize}px`;

  function dockStyle(index: number, origin = 0) {
    const { x, y, size, fontSize } = getDock(index, docked.length, layout.centerSize);
    return place(origin + x, origin + y, size, fontSize);
  }

  function bubbleStyle(bubble: Bubble, index: number) {
    if (bubble.tag && bubble.tag === picking) {
      return `${dockStyle(docked.length - 1, (width - layout.centerSize) / 2)}; ${look(picking, 50)}`;
    }
    const { x, y } = positions[index];
    const size = layout.bubbleSize;
    const fontSize = bubble.kind === 'link' && bubble.name.length > 20 && size < 120 ? 11 : 13;
    const rows = Math.floor((size * 0.75) / fontSize / 1.15);
    const percent = Math.round(10 + (40 * countOf(bubble)) / maxCount);
    return `${place(x, y, size, fontSize)}; --rows: ${rows}; ${look(bubble.tag, percent)}`;
  }

  const visibleTags = ({ link }: LinkBubble) => link.allTags.filter((tag) => app.isVisible(tag)).join(', ');

  function pick(tag: string) {
    if (picking) return;
    picking = tag;
    setTimeout(
      () => {
        if (!picking) return; // cancelled with Esc
        app.query = '';
        app.select([...app.selected, picking]);
        picking = null;
      },
      prefersReducedMotion.current ? 0 : PICK_MS,
    );
  }

  function back() {
    if (picking) picking = null;
    else if (app.selected.length) app.select(app.selected.slice(0, -1));
  }

  function onkeydown(e: KeyboardEvent) {
    const active = document.activeElement;
    const typing =
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLSelectElement;
    if (e.key === '/' && !typing) {
      e.preventDefault();
      filter.focus();
    } else if (e.key === 'Escape') {
      if (typing && active.value) return;
      if (active === filter) filter.blur();
      else back();
    }
  }
</script>

<svelte:window {onkeydown} />

<section aria-label="Tag map">
  <nav aria-label="Selected tags">
    {#if app.selected.length}
      {#each ['All', ...app.selected] as name, level (level)}
        {#if level}<span>›</span>{/if}
        <button type="button" onclick={() => app.select(app.selected.slice(0, level))}>{name}</button>
      {/each}
    {/if}
  </nav>

  <input
    type="search"
    placeholder="Filter tags, Enter picks the first"
    aria-label="Filter tags"
    autocomplete="off"
    bind:this={filter}
    bind:value={app.query}
    onkeydown={(e) => {
      if (e.key === 'Enter') stage.querySelector<HTMLElement>('.bubble')?.click();
    }}
  />

  <div class={['stage', { picking }]} bind:this={stage} bind:clientWidth={width}>
    {#if width}
      <svg viewBox="0 0 {width} {width}" aria-hidden="true">
        {#each positions as { x, y }, i (i)}
          <line x1={width / 2} y1={width / 2} x2={x} y2={y} />
        {/each}
      </svg>

      <button
        class={['circle center', { selected: docked.length }]}
        type="button"
        style:--size="{layout.centerSize}px"
        disabled={!app.selected.length}
        aria-label={app.selected.length
          ? `${app.selected.join(' + ')}, ${plural(app.matching.length, 'link')}. Go back one level`
          : 'All tags'}
        onclick={back}
      >
        <span class="title">{app.ready ? 'All tags' : 'Loading…'}</span>
        <span class="count">{app.ready ? plural(app.matching.length, 'link') : ''}</span>
        {#each app.selected as tag, i (tag)}
          <span class={['circle mini', { icon: iconOf(tag) }]} style="{dockStyle(i)}; {look(tag, 50)}">
            {#if !iconOf(tag)}<span class="name">{tag}</span>{/if}
          </span>
        {/each}
      </button>

      {#each shown as bubble, i (keyOf(bubble))}
        {#if bubble.kind === 'link'}
          <a
            class={['circle bubble', { icon: iconOf(bubble.tag) }]}
            style={bubbleStyle(bubble, i)}
            href={bubble.link.url}
            target="_blank"
            rel="noopener noreferrer"
            title="{bubble.link.title} · {visibleTags(bubble)}"
            aria-label="Open {bubble.link.title}, tagged {visibleTags(bubble)}"
          >
            {#if !iconOf(bubble.tag)}<span class="name">{bubble.name}</span>{/if}
            <span class="badge">↗</span>
          </a>
        {:else}
          <button
            class={['circle bubble', { icon: iconOf(bubble.tag), picked: bubble.tag === picking }]}
            style={bubbleStyle(bubble, i)}
            type="button"
            title="{bubble.tag} · {plural(bubble.count, 'link')}"
            aria-label="{bubble.tag}, {plural(bubble.count, 'link')}"
            onclick={() => pick(bubble.tag)}
          >
            {#if !iconOf(bubble.tag)}<span class="name">{bubble.tag}</span>{/if}
            {#if bubble.tag !== picking}<span class="badge">{bubble.count}</span>{/if}
          </button>
        {/if}
      {/each}

      {#if hidden}
        <button
          class="circle bubble more"
          style={moreStyle}
          type="button"
          aria-label="{hidden} more, use the filter"
          onclick={() => filter.focus()}
        >
          <span class="name">+{hidden}</span>
          <span class="note">type to filter</span>
        </button>
      {/if}
    {/if}
  </div>

  <p>{hint}</p>
</section>

<style>
  section {
    position: relative;
    height: 100svh;
    padding: 0 16px;
    display: grid;
    place-items: center;
  }

  nav {
    position: absolute;
    top: 8px;
    left: 16px;
    right: 16px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    color: var(--mute);
  }
  nav button {
    min-height: 36px;
    border: 0;
    background: none;
    padding: 0 6px;
    border-radius: 8px;
  }
  nav button:last-child {
    color: var(--ink);
    font-weight: 500;
  }

  /* The filter is only visible while focused or filled. */
  input {
    position: fixed;
    z-index: 4;
    top: 8px;
    left: 50%;
    translate: -50%;
    width: min(320px, 100% - 32px);
    min-height: 44px;
    padding: 0 14px;
    border-radius: 22px;
    border: 1px solid var(--line);
    background: var(--card);
  }
  input:placeholder-shown:not(:focus) {
    opacity: 0;
    pointer-events: none;
  }

  p {
    position: absolute;
    bottom: 12px;
    left: 16px;
    right: 16px;
    margin: 0;
    text-align: center;
    color: var(--mute);
    font-size: 14px;
    line-height: 1.3;
  }

  .stage {
    position: relative;
    width: min(100%, 680px, 100svh - 112px);
    aspect-ratio: 1;
    user-select: none;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  line {
    stroke: var(--line);
    stroke-width: 1.5;
  }
  .picking line {
    opacity: 0;
    transition: opacity 0.35s;
  }

  .circle {
    position: absolute;
    left: var(--x, 50%);
    top: var(--y, 50%);
    width: var(--size);
    height: var(--size);
    transform: translate(-50%, -50%);
    padding: 4px;
    border: 1px solid var(--line);
    border-radius: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    line-height: 1.15;
    color: var(--ink);
    --glide: 0.4s cubic-bezier(0.3, 0.7, 0.2, 1);
    transition:
      left var(--glide),
      top var(--glide),
      width 0.4s,
      height 0.4s,
      font-size 0.4s,
      opacity 0.3s,
      scale 0.4s;
  }
  .name {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }
  .icon {
    background: var(--icon-bg) center / cover no-repeat;
  }

  .bubble {
    text-decoration: none;
  }
  .bubble:hover {
    border-color: var(--acc);
  }
  /* New bubbles fly out from the centre; the others fade when one is picked. */
  @starting-style {
    .bubble {
      left: 50%;
      top: 50%;
      opacity: 0;
      scale: 0.4;
    }
  }
  .picking .bubble:not(.picked) {
    opacity: 0;
    scale: 0.4;
  }
  .picked {
    z-index: 3;
  }
  a .name {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--rows);
    line-clamp: var(--rows);
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .more {
    border-style: dashed;
    background: transparent;
  }
  .note {
    color: var(--mute);
  }

  .badge {
    position: absolute;
    left: 85.4%;
    top: 14.6%;
    transform: translate(-50%, -50%);
    min-width: 22px;
    height: 22px;
    padding: 0 6px;
    border-radius: 11px;
    display: grid;
    place-items: center;
    background: var(--ink);
    color: var(--bg);
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    box-shadow: 0 0 0 2px var(--bg);
  }
  @media (max-width: 560px) {
    .badge {
      left: 92%;
      top: 8%;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      font-size: 10px;
    }
  }

  .center {
    z-index: 2;
    padding: 12px;
    border: 0;
    background: var(--ink);
    color: var(--bg);
    line-height: inherit;
    box-shadow:
      0 0 0 6px var(--bg),
      0 0 0 8px var(--acc);
  }
  .title {
    max-width: 92%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: clamp(17px, 2.6vw, 26px);
    font-weight: 600;
    line-height: 1.1;
  }
  .count {
    margin-top: 4px;
    font-size: 13px;
    opacity: 0.75;
  }
  .selected .title {
    display: none;
  }
  .selected .count {
    position: absolute;
    bottom: 7%;
    margin: 0;
    line-height: 1.2;
  }

  .mini {
    animation: bob 4s ease-in-out infinite;
  }
  .mini:nth-of-type(even) {
    animation-duration: 5s;
  }
  @keyframes bob {
    50% {
      translate: 0 -4px;
    }
  }
</style>
