import { getLinks, getTags } from './api.ts';
import { isVisible, resolveSelection } from './map.ts';
import type { Link, Tag } from './map.ts';

/** Everything the components share. */
class AppState {
  links = $state.raw<Link[]>([]);
  tags = $state.raw<Tag[]>([]);
  /** The selected tags in order. Kept in the URL path (/TSS/clinical-module) so a reload restores them. */
  selected = $state.raw(location.pathname.split('/').filter(Boolean).map(decodeURIComponent));
  /** The text in the filter box. */
  query = $state('');
  ready = $state(false);
  loadError = $state('');
  /** Result of the last action, shown below the lists. */
  message = $state('');

  tagsByName = $derived(new Map(this.tags.map((tag) => [tag.tag, tag])));
  /** The links that have all the selected tags. */
  matching = $derived(this.links.filter((link) => this.selected.every((tag) => link.allTags.includes(tag))));

  isVisible(tag: string) {
    return isVisible(tag, this.selected, this.tagsByName);
  }

  select(tags: string[]) {
    this.selected = tags;
    history.replaceState(null, '', '/' + tags.map(encodeURIComponent).join('/'));
  }

  async load() {
    try {
      const [links, tags] = await Promise.all([getLinks(), getTags()]);
      this.links = links;
      this.tags = tags.sort((a, b) => a.tag.localeCompare(b.tag));
      this.select(resolveSelection(this.selected, this.tagsByName));
      this.loadError = '';
    } catch (e) {
      this.loadError = this.message = `Couldn’t load links: ${errorText(e)}`;
    }
    this.ready = true;
  }

  /** Run a change, reload, and report how it went. Returns whether it worked. */
  async change<T>(action: () => Promise<T>, success: (result: T) => string, failure: string) {
    try {
      const result = await action();
      await this.load();
      this.message = success(result);
      return true;
    } catch (e) {
      this.message = `${failure}: ${errorText(e)}`;
      return false;
    }
  }
}

export const app = new AppState();

export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;
