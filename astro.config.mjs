import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
export default defineConfig({ site: 'https://www.aniquebio.com', trailingSlash: 'always', integrations: [sitemap()], devToolbar: { enabled: false }, vite: { build: { chunkSizeWarningLimit: 900 } } });
