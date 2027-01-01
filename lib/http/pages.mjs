// Páginas: arquivos gerados pelo Astro em dist/client e, para rotas renderizadas no servidor
// (loja e sitemap), o handler do Astro em dist/server/entry.mjs, que recebe o catálogo em Astro.locals.
import { stat, readdir } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { resolve, extname, sep, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { SECURITY_HEADERS, json } from './respond.mjs';

// Arquivos de _astro levam o conteúdo no nome. As fotos não: valem um dia no navegador, e foto trocada pede nome novo.
const cacheFor = target => target.includes(`${sep}_astro${sep}`) ? 'public, max-age=31536000, immutable' : target.includes(`${sep}fotos${sep}`) ? 'public, max-age=86400' : 'no-cache';

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

// Rotas conhecidas (para validar o caminho dos eventos de medição): páginas estáticas geradas.
async function staticPaths(root) {
  const paths = new Set();
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name === 'index.html') paths.add(`/${relative(root, dir).split(sep).filter(Boolean).map(p => `${p}/`).join('')}`);
    }
  }
  await walk(root);
  return paths;
}

export async function createPages({ root, ssrEntry, locals }) {
  const client = existsSync(join(root, 'client')) ? join(root, 'client') : root;
  const entry = ssrEntry ?? join(root, 'server', 'entry.mjs');
  const ssr = existsSync(entry) ? (await import(pathToFileURL(entry).href)).handler : null;
  // Segunda versão da página inicial: sai em / (app/controllers/home.mjs). O endereço do arquivo não é público.
  const second = join(client, 'inicio', '2');
  const known = await staticPaths(client);
  const homes = known.delete('/inicio/2/') ? ['1', '2'] : ['1'];

  async function sendFile(req, res, target, status, headers = {}) {
    const contentType = MIME[extname(target)] || 'application/octet-stream';
    const compress = /text|json|xml|svg/.test(contentType) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': contentType, 'cache-control': cacheFor(target), vary: 'Accept-Encoding', ...(compress ? { 'content-encoding': 'gzip' } : {}), ...headers });
    if (req.method === 'HEAD') return res.end();
    await (compress ? pipeline(createReadStream(target), createGzip(), res) : pipeline(createReadStream(target), res));
  }
  const notFound = (req, res) => sendFile(req, res, resolve(client, '404.html'), 404).catch(() => json(res, 404, { error: 'not_found' }));

  const api = {
    known, homes,
    // Página inicial na versão pedida, com os cabeçalhos de quem escolheu. Sem arquivo estático, segue o caminho comum.
    async home(req, res, url, version, headers) {
      const target = version === '2' ? join(second, 'index.html') : join(client, 'index.html');
      return existsSync(target) ? sendFile(req, res, target, 200, headers) : api.handle(req, res, url);
    },
    async handle(req, res, url) {
      if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, { error: 'method_not_allowed' });
      let target = resolve(client, `.${decodeURIComponent(url.pathname)}`);
      if (!target.startsWith(client + sep) && target !== client) return json(res, 403, { error: 'forbidden' });
      if (target === second || target.startsWith(second + sep)) { res.writeHead(302, { ...SECURITY_HEADERS, 'cache-control': 'no-store', location: `/${url.search}` }); return res.end(); }
      try {
        const info = await stat(target);
        if (info.isDirectory()) {
          if (!url.pathname.endsWith('/')) { res.writeHead(308, { ...SECURITY_HEADERS, location: `${url.pathname}/${url.search}` }); return res.end(); }
          target = resolve(target, 'index.html'); await stat(target);
        }
        return sendFile(req, res, target, 200);
      } catch { /* Não é arquivo estático: tenta a rota renderizada no servidor. */ }
      if (!ssr) return notFound(req, res);
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
      // A loja muda com a sessão de quem abre: nenhum cache compartilhado pode guardar.
      res.setHeader('cache-control', 'private, no-cache'); res.setHeader('vary', 'Cookie');
      return ssr(req, res, () => notFound(req, res), await locals(req));
    },
  };
  return api;
}
