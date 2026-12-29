import type { Link, Tag } from './map.ts';

export type LinkInput = { title: string; url: string; tags: string };
export type TagInput = { name: string; icon: string; parent: string };

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch('/api' + path, {
    method,
    // Asking for JSON makes oauth2-proxy answer 401 instead of its sign-in page.
    headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) throw new Error('you’re signed out, reload the page to sign in again');
  if (!res.ok) {
    const error = await res.json().then(
      (b) => b.error,
      () => null,
    );
    throw new Error(error || `${res.status} ${res.statusText}`);
  }
  return res.status === 204 ? (undefined as T) : await res.json();
}

const linkPath = (id: string) => '/links/' + encodeURIComponent(id);

export const getUser = () => request<{ email: string }>('GET', '/me');
export const getLinks = () => request<Link[]>('GET', '/links');
export const getTags = () => request<Tag[]>('GET', '/tags');
export const createLink = (link: LinkInput) => request<Link>('POST', '/links', link);
export const updateLink = (id: string, link: LinkInput) => request<Link>('PUT', linkPath(id), link);
export const deleteLink = (id: string) => request<void>('DELETE', linkPath(id));
export const updateTag = (key: string, tag: TagInput) =>
  request<void>('PUT', '/tags/' + encodeURIComponent(key), tag);
export const importAll = (data: unknown) => request<{ imported: number }>('POST', '/links/import', data);
