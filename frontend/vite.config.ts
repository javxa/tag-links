import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [svelte()],
  // `npm run dev` serves the UI and passes API calls on to the running backend.
  server: { proxy: { '/api': process.env.API_URL ?? 'http://localhost:3000' } },
});
