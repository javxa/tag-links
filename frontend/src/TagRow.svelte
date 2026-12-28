<script lang="ts">
  import { tick } from 'svelte';
  import { updateTag } from './api.ts';
  import { isUploaded, readIcon } from './icon.ts';
  import type { Tag } from './map.ts';
  import { app, errorText, plural } from './state.svelte.ts';

  const NEW_PARENT = ',new'; // can't be a real tag, names have no commas

  let { tag }: { tag: Tag } = $props();

  // Editable copies that follow the saved tag: each load sets them again.
  let name = $derived(tag.tag);
  let icon = $derived(tag.icon ?? '');
  let parent = $derived(tag.parent ?? '');

  // Shows an uploaded or removed image right away, but a typed URL only once it's saved.
  const preview = $derived(icon && !isUploaded(icon) ? tag.icon : icon);
  let fileInput: HTMLInputElement;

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

  async function useImage(file?: File) {
    if (!file) return;
    try {
      icon = await readIcon(file);
      app.message = `Image added to ${tag.tag}. Press Save to keep it.`;
    } catch (e) {
      app.message = `Couldn’t use the image: ${errorText(e)}`;
    }
  }

  /** Take a pasted image, wherever in the row the focus is. Text (Office adds a picture of it) pastes as usual. */
  function paste(e: ClipboardEvent) {
    const file = e.clipboardData?.files[0];
    if (!file?.type.startsWith('image/') || e.clipboardData?.getData('text/plain')) return;
    e.preventDefault();
    useImage(file);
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

<form onsubmit={save} onpaste={paste}>
  <span
    class={['icon', { image: preview }]}
    title={plural(tag.count, 'link')}
    style:background-image={preview ? `url(${JSON.stringify(preview)})` : null}
  >
    {preview ? '' : tag.count}
  </span>
  <input aria-label="Name of tag {tag.tag}" required maxlength="64" bind:value={name} />
  <div class="second image-field">
    {#if isUploaded(icon)}
      <button class="btn" type="button" onclick={() => (icon = '')}>Remove image</button>
    {:else}
      <input aria-label="Icon for {tag.tag}" placeholder="Image or URL" bind:value={icon} />
    {/if}
    <button class="btn" type="button" onclick={() => fileInput.click()}>Upload</button>
    <input
      type="file"
      accept="image/*"
      hidden
      aria-label="Icon image for {tag.tag}"
      bind:this={fileInput}
      onchange={async (e) => {
        const input = e.currentTarget;
        await useImage(input.files?.[0]);
        input.value = ''; // so the same file can be chosen again
      }}
    />
  </div>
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
  .image-field {
    display: flex;
    gap: 8px;
  }
  .image-field > :first-child {
    flex: 1;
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
