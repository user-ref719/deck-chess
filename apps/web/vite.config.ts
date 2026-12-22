import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative, because GitHub Pages serves the site from a subfolder.
  base: './',
  plugins: [svelte()],
});
