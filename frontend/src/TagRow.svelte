<script lang="ts">
  import { tick } from 'svelte';
  import { updateTag } from './api.ts';
  import type { Tag } from './map.ts';
  import { app, plural } from './state.svelte.ts';

  const NEW_PARENT = ',new'; // can't be a real tag, names have no commas

  let { tag }: { tag: Tag } = $props();

  // Editable copies that follow the saved tag: each load sets them again.
  let name = $derived(tag.tag);
  let icon = $derived(tag.icon ?? '');
  let parent = $derived(tag.parent ?? '');

  const parentOptions = $derived.by(() => {
    const names = app.tags.map((t) => t.tag).filter((other) => other !== tag.tag);
    return parent && !names.includes(parent) ? [parent, ...names] : names;
  });

  /** "New tag…" asks for a name. The tag itself is created on Save. */
  async function chooseParent(select: HTMLSelectElement) {
    parent =
      select.value === NEW_PARENT
        ? prompt('Name of the new parent tag')?.trim() || (tag.parent ?? '')
        : select.value;
    await tick();
    select.value = parent;
  }

  function save(e: SubmitEvent) {
    e.preventDefault();
    const oldName = tag.tag;
    const newName = name.trim().replace(/\s+/g, '-');
    app.change(
      async () => {
        await updateTag(oldName, { name: newName, icon, parent });
        app.selected = app.selected.map((t) => (t === oldName ? newName : t));
      },
      () => `Saved ${newName}.`,
      'Couldn’t save tag',
    );
  }
</script>

<form onsubmit={save}>
  <span
    class={['icon', { image: tag.icon }]}
    title={plural(tag.count, 'link')}
    style:background-image={tag.icon ? `url(${JSON.stringify(tag.icon)})` : null}
  >
    {tag.icon ? '' : tag.count}
  </span>
  <input aria-label="Name of tag {tag.tag}" required maxlength="64" bind:value={name} />
  <input
    class="second"
    aria-label="Icon URL for {tag.tag}"
    placeholder="Icon URL (optional)"
    bind:value={icon}
  />
  <select
    class="second"
    aria-label="Parent of {tag.tag}"
    value={parent}
    onchange={(e) => chooseParent(e.currentTarget)}
  >
    <option value="">No parent</option>
    {#each parentOptions as option (option)}
      <option value={option}>{option}</option>
    {/each}
    <option value={NEW_PARENT}>New tag…</option>
  </select>
  <button class="btn" type="submit">Save</button>
</form>

<style>
  form {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr) minmax(0, 1.3fr) minmax(0, 1fr) auto;
    gap: 8px;
    align-items: center;
    padding: 10px 0;
    border-top: 1px solid var(--line);
  }
  input,
  select {
    width: 100%;
    min-height: 40px;
    padding: 6px 10px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--bg);
    font-size: 15px;
  }
  .btn {
    min-height: 40px;
  }
  .icon {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: 1px solid var(--line);
    background: color-mix(in srgb, var(--acc) 20%, var(--card)) center / cover no-repeat;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    color: var(--mute);
  }
  .image {
    background-color: var(--icon-bg);
  }
  @media (max-width: 560px) {
    form {
      grid-template-columns: 44px minmax(0, 1fr) auto;
    }
    .second {
      grid-column: 2;
    }
  }
</style>
