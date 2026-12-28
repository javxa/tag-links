<script lang="ts">
  import TagRow from './TagRow.svelte';
  import { app } from './state.svelte.ts';

  const shown = $derived(
    app.tags.filter(({ tag }) => tag.toLowerCase().includes(app.query.trim().toLowerCase())),
  );
</script>

<div class="head"><h2>Tags ({app.tags.length})</h2></div>
<p>
  Rename a tag, or give it an icon: paste an image or its URL, or upload a file. A tag with an icon shows just
  the image in the map. A tag with a parent stays hidden until the parent is selected, and its links count as
  tagged with the parent too. Press / to filter this list and the map.
</p>
<ul>
  {#each shown as tag (tag.tag)}
    <li><TagRow {tag} /></li>
  {:else}
    <li class="empty">
      {app.tags.length ? 'No tags match the filter.' : 'Tags show up here once links have them.'}
    </li>
  {/each}
</ul>

<style>
  p {
    margin: 0 0 8px;
    font-size: 14px;
    color: var(--mute);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .empty {
    padding: 12px 0;
    color: var(--mute);
  }
</style>
