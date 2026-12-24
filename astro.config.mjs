import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

// Páginas estáticas por padrão. As que leem produtos cadastrados (loja, sitemap) usam `prerender = false`
// e são renderizadas pelo servidor em lib/http/pages.mjs, que entrega o catálogo em Astro.locals.
export default defineConfig({
  site: 'https://rogplabs.rogpe.tech',
  srcDir: './app/views',
  output: 'static',
  adapter: node({ mode: 'middleware' }),
  // Fontes pequenas viravam data: URI e a CSP (font-src 'self') as bloqueava.
  vite: { build: { assetsInlineLimit: 0 } },
});
