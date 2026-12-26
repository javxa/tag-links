<script lang="ts">
  import { untrack } from 'svelte';
  import { createLink, updateLink } from './api.ts';
  import type { Link } from './map.ts';
  import { app } from './state.svelte.ts';

  let { link, onclose }: { link?: Link; onclose: () => void } = $props();

  // Only the starting values: the parent makes a new form for each link.
  let title = $state(untrack(() => link?.title ?? ''));
  let url = $state(untrack(() => link?.url ?? ''));
  let tags = $state(untrack(() => (link?.tags ?? tagsForNewLink()).join(', ')));
  let tagsInput: HTMLInputElement;

  const parts = $derived(tags.split(',').map((part) => part.trim()));
  /** The tag being typed, after the last comma. */
  const typing = $derived(parts.at(-1)!.toLowerCase());
  const suggestions = $derived.by(() => {
    const used = parts.map((part) => part.toLowerCase().replace(/\s+/g, '-'));
    return app.tags
      .filter(({ tag }) => !used.includes(tag.toLowerCase()) && tag.toLowerCase().includes(typing))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  });

  /** The selected tags, without parents that a selected child already brings along. */
  function tagsForNewLink() {
    const parents = app.selected.map((tag) => app.tagsByName.get(tag)?.parent);
    return app.selected.filter((tag) => !parents.includes(tag));
  }

  function addTag(tag: string) {
    const isCompletion = tag.toLowerCase().includes(typing);
    const kept = (isCompletion ? parts.slice(0, -1) : parts).filter(Boolean);
    tags = [...kept, tag].join(', ') + ', ';
    tagsInput.focus();
  }

  async function save(e: SubmitEvent) {
    e.preventDefault();
    const input = { title, url, tags };
    const saved = await app.change(
      () => (link ? updateLink(link.id, input) : createLink(input)),
      () => 'Saved.',
      'Couldn’t save',
    );
    if (saved) onclose();
  }
</script>

<form autocomplete="off" onsubmit={save}>
  <label>
    Title
    <input required placeholder="Payments – Grafana" bind:value={title} {@attach (input) => input.focus()} />
  </label>
  <label>
    URL
    <input required placeholder="https://grafana.example.com/d/payments" bind:value={url} />
  </label>
  <label>
    Tags, comma separated
    <input placeholder="payments, grafana" bind:value={tags} bind:this={tagsInput} />
  </label>
  <div class="suggestions">
    {#each suggestions as { tag } (tag)}
      <button type="button" class="chip" onclick={() => addTag(tag)}>+ {tag}</button>
    {/each}
  </div>
  <div class="row">
    <button class="btn pri" type="submit">{link ? 'Save changes' : 'Save link'}</button>
    <button class="btn" type="button" onclick={onclose}>Cancel</button>
  </div>
</form>

<style>
  form {
    display: grid;
    gap: 10px;
    padding: 14px;
    margin-bottom: 14px;
    border: 1px solid var(--line);
    border-radius: 14px;
  }
  label {
    display: grid;
    gap: 4px;
    font-size: 14px;
    color: var(--mute);
  }
  input {
    min-height: 44px;
    font-size: 16px;
    padding: 8px 12px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--bg);
    color: var(--ink);
  }
  .suggestions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>
