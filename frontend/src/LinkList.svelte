<script lang="ts">
  import { deleteLink } from './api.ts';
  import LinkForm from './LinkForm.svelte';
  import { getLinkPaths } from './map.ts';
  import type { Link } from './map.ts';
  import { app, plural } from './state.svelte.ts';

  /** The open form, if any. No `link` means a new one. */
  let form = $state.raw<{ link?: Link } | null>(null);
  /** Id of the link whose delete button was clicked once. */
  let confirming = $state<string | null>(null);

  const links = $derived([...app.matching].sort((a, b) => a.title.localeCompare(b.title)));

  $effect(() => {
    app.selected; // moving around the map cancels a pending delete
    confirming = null;
  });

  function withoutScheme(url: string) {
    const { host, pathname } = new URL(url);
    return host + pathname.replace(/\/$/, '');
  }

  /** Select a tag along with its parents, as a child can't be selected without them. */
  function addPath(path: string[]) {
    const added = path.filter((tag) => !app.selected.includes(tag));
    if (!added.length) return;
    app.select([...app.selected, ...added]);
    scrollTo({ top: 0, behavior: 'smooth' });
  }

  function remove(id: string) {
    if (confirming !== id) {
      confirming = id;
      return;
    }
    confirming = null;
    app.change(
      () => deleteLink(id),
      () => 'Deleted.',
      'Couldn’t delete',
    );
  }
</script>

<div class="head">
  <h2>
    {app.selected.length
      ? `${plural(links.length, 'link')} tagged ${app.selected.join(' + ')}`
      : `All links (${links.length})`}
  </h2>
  <button class="btn pri" type="button" onclick={() => (form = {})}>Add link</button>
</div>

{#if form}
  {#key form}
    <LinkForm link={form.link} onclose={() => (form = null)} />
  {/key}
{/if}

<ul>
  {#each links as link (link.id)}
    <li>
      <div>
        <a href={link.url} target="_blank" rel="noopener noreferrer">{link.title}</a>
        <div class="url">{withoutScheme(link.url)}</div>
      </div>
      <div class="actions">
        <button type="button" onclick={() => (form = { link })}>Edit</button>
        <button type="button" class={{ warn: confirming === link.id }} onclick={() => remove(link.id)}>
          {confirming === link.id ? 'Confirm delete' : 'Delete'}
        </button>
      </div>
      <div class="tags">
        {#each getLinkPaths(link, app.tagsByName) as path (path.join('>'))}
          <button
            type="button"
            class={['chip', { on: path.every((tag) => app.selected.includes(tag)) }]}
            onclick={() => addPath(path)}
          >
            {path.join('>')}
          </button>
        {/each}
      </div>
    </li>
  {/each}
</ul>
{#if app.ready && !links.length}
  <p>{app.links.length ? 'No links match.' : 'Your links will show up here.'}</p>
{/if}

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    padding: 12px 0;
    border-top: 1px solid var(--line);
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 12px;
  }
  a {
    color: var(--ink);
    font-weight: 500;
    text-decoration-color: var(--acc);
    text-underline-offset: 3px;
    overflow-wrap: anywhere;
  }
  .url {
    font-size: 13px;
    color: var(--mute);
    overflow-wrap: anywhere;
  }
  .tags {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .actions {
    display: flex;
    gap: 4px;
    align-items: start;
  }
  .actions button {
    min-height: 36px;
    padding: 0 10px;
    border-radius: 10px;
    border: 1px solid transparent;
    background: none;
    color: var(--mute);
    font-size: 14px;
  }
  .actions button:hover {
    border-color: var(--line);
    color: var(--ink);
  }
  .actions button.warn {
    color: #fff;
    background: #d4351c;
  }
  p {
    margin: 16px 0;
    padding: 16px 0;
    color: var(--mute);
  }
</style>
