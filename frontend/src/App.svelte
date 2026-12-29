<script lang="ts">
  import { getUser } from './api.ts';
  import ImportExport from './ImportExport.svelte';
  import LinkList from './LinkList.svelte';
  import TagMap from './TagMap.svelte';
  import TagList from './TagList.svelte';
  import { app } from './state.svelte.ts';

  let tab = $state<'links' | 'tags'>('links');

  function open(next: typeof tab) {
    tab = next;
    app.message = '';
  }

  app.load();
</script>

<svelte:document
  onvisibilitychange={() => {
    if (document.visibilityState === 'visible' && app.ready) app.load();
  }}
/>

<main>
  <TagMap />
  <div class="lists">
    <div class="tabs" role="tablist">
      <button
        type="button"
        role="tab"
        id="linksTab"
        aria-controls="linksPanel"
        aria-selected={tab === 'links'}
        onclick={() => open('links')}
      >
        Links
      </button>
      <button
        type="button"
        role="tab"
        id="tagsTab"
        aria-controls="tagsPanel"
        aria-selected={tab === 'tags'}
        onclick={() => open('tags')}
      >
        Tags
      </button>
    </div>
    <!-- Hidden rather than removed, so a half-filled form survives switching tabs. -->
    <div class="panel" role="tabpanel" id="linksPanel" aria-labelledby="linksTab" hidden={tab !== 'links'}>
      <LinkList />
      <ImportExport />
      <p class="status" role="status">{app.message}</p>
    </div>
    <div class="panel" role="tabpanel" id="tagsPanel" aria-labelledby="tagsTab" hidden={tab !== 'tags'}>
      <TagList />
      <p class="status" role="status">{app.message}</p>
    </div>
    {#await getUser() then { email }}
      <p class="user">{email} · <a href="/oauth2/sign_out?rd=/">Sign out</a></p>
    {:catch}
      <!-- Loading the links fails for the same reason and says so. -->
    {/await}
  </div>
</main>

<style>
  .lists {
    max-width: 860px;
    margin: 0 auto;
    padding: 16px 16px 48px;
  }
  .tabs {
    display: flex;
    gap: 6px;
    margin-bottom: 12px;
  }
  .tabs button {
    min-height: 40px;
    padding: 0 16px;
    border-radius: 20px;
    border: 1px solid var(--line);
    background: transparent;
    color: var(--mute);
  }
  .tabs button[aria-selected='true'] {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--bg);
    font-weight: 500;
  }
  .panel {
    background: var(--card);
    border-radius: 20px;
    padding: 20px;
    border: 1px solid var(--line);
  }
  .user {
    margin: 12px 20px 0;
    font-size: 14px;
    color: var(--mute);
  }
  .user a {
    color: inherit;
  }
  .status {
    font-size: 14px;
    color: var(--mute);
    min-height: 20px;
    margin: 8px 0 0;
  }
</style>
