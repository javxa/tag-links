<script lang="ts">
  import { importAll } from './api.ts';
  import { app, errorText, plural } from './state.svelte.ts';

  const EXAMPLE = JSON.stringify({
    tags: [{ name: 'github', icon: 'https://github.com/favicon.ico' }],
    links: [
      { title: 'Payments repo', url: 'https://github.com/acme/payments', tags: ['payments', 'github'] },
    ],
  });

  let json = $state('');

  async function importJson() {
    let data: unknown;
    try {
      data = JSON.parse(json);
    } catch (e) {
      app.message = `Nothing imported, that isn’t valid JSON: ${errorText(e)}`;
      return;
    }
    const imported = await app.change(
      () => importAll(data),
      (result) => `Imported ${plural(result.imported, 'link')}.`,
      'Import failed, nothing was saved',
    );
    if (imported) json = '';
  }

  async function exportJson() {
    const tags = app.tags.map(({ tag, icon, parent }) => ({ name: tag, icon, parent }));
    const links = app.links.map(({ title, url, tags }) => ({ title, url, tags }));
    const text = JSON.stringify({ tags, links }, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      app.message = `Copied ${plural(links.length, 'link')} and ${plural(tags.length, 'tag')} as JSON.`;
    } catch {
      json = text;
      app.message = 'Copy was blocked, so the JSON is in the box above to select.';
    }
  }
</script>

<details>
  <summary>Import and export</summary>
  <p>JSON with your links, tags, tag icon URLs and parents. Importing adds to what’s already here.</p>
  <textarea aria-label="JSON to import" placeholder={EXAMPLE} bind:value={json}></textarea>
  <div class="row">
    <button class="btn pri" type="button" onclick={importJson}>Import JSON</button>
    <button class="btn" type="button" onclick={exportJson}>Copy all as JSON</button>
  </div>
</details>

<style>
  details {
    margin-top: 18px;
    border-top: 1px solid var(--line);
    padding-top: 12px;
  }
  summary {
    cursor: pointer;
    min-height: 36px;
    display: flex;
    align-items: center;
    color: var(--mute);
  }
  p {
    margin: 6px 0;
    font-size: 14px;
    color: var(--mute);
  }
  textarea {
    width: 100%;
    min-height: 140px;
    margin-bottom: 8px;
    padding: 8px 12px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--bg);
    color: var(--ink);
    font-family: ui-monospace, monospace;
    font-size: 14px;
  }
</style>
