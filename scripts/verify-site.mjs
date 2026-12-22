import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

// Páginas estáticas em dist/client; a loja e o sitemap são renderizados pelo servidor (dist/server).
const dist = resolve('dist/client');
const requiredRoutes = [
  'index.html',
  '404.html',
  'radar/index.html',
  'registro/index.html',
  'privacidade/index.html',
  'termos/index.html',
  'contato/index.html',
  'clinica/index.html',
  'projetos/index.html',
  'admin/index.html',
  'acesso/index.html',
  'llms.txt',
  'robots.txt',
];

for (const route of requiredRoutes) {
  if (!existsSync(join(dist, route))) throw new Error(`Build não gerou dist/${route}.`);
}

function walk(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function resolveInternalPath(href) {
  const path = href.split('#')[0].split('?')[0];
  if (!path || path.startsWith('/api/') || path.startsWith('/recursos/')) return null;
  if (extname(path)) return join(dist, path.replace(/^\//, ''));
  return join(dist, path.replace(/^\//, ''), 'index.html');
}

const htmlFiles = walk(dist).filter((file) => file.endsWith('.html'));
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  for (const marker of ['<title>', 'name="description"', 'rel="canonical"', 'href="/favicon.svg"']) {
    if (!html.includes(marker)) throw new Error(`${file.replace(`${dist}/`, '')}: metadado ausente (${marker}).`);
  }
  if (/href=["']#["']/.test(html)) throw new Error(`${file.replace(`${dist}/`, '')}: link vazio encontrado.`);
  const ids = new Set([...html.matchAll(/\sid=["']([^"']+)["']/g)].map((match) => match[1]));
  for (const [, href] of html.matchAll(/href=["']([^"']+)["']/g)) {
    if (/^(https?:|mailto:|tel:)/.test(href)) continue;
    if (href.startsWith('#')) {
      if (!ids.has(href.slice(1))) throw new Error(`${file.replace(`${dist}/`, '')}: âncora ausente (${href}).`);
      continue;
    }
    const target = resolveInternalPath(href);
    if (target && !existsSync(target)) throw new Error(`${file.replace(`${dist}/`, '')}: link interno sem destino (${href}).`);
  }
}

const homeHtml = readFileSync(join(dist, 'index.html'), 'utf8');
// Scripts compartilhados entre páginas saem em arquivos /_astro/. A verificação inclui os scripts que a home carrega.
const homeScripts = [...homeHtml.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => readFileSync(join(dist, m[1]), 'utf8'));
const home = [homeHtml, ...homeScripts].join('\n');
if (!home.includes('href="https://www.instagram.com/rogplabs/"')) throw new Error('Canal oficial do Instagram ausente da home.');
for (const expected of ['agora no laboratório', 'Cada posição precisa explicar o porquê', 'data-request-form', '/api/newsletter/subscribe', 'Confira seu e-mail para confirmar a inscrição.']) {
  if (!home.includes(expected)) throw new Error(`Conteúdo essencial ausente da home: ${expected}`);
}

if (!existsSync(resolve('dist/server/entry.mjs'))) throw new Error('Build não gerou o handler do servidor (dist/server/entry.mjs).');

console.log(`Verificação concluída: ${htmlFiles.length} páginas HTML, rotas, links internos, SEO, handler do servidor.`);
