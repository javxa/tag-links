import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

// Who to be when API_URL is a backend without oauth2-proxy in front. The proxy ignores this header.
const headers = { 'x-forwarded-email': process.env.API_USER ?? 'dev@localhost' };
const target = process.env.API_URL ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [svelte()],
  // `npm run dev` serves the UI and passes API calls on to the running backend.
  server: { proxy: { '/api': { target, headers } } },
});
