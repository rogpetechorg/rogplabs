import { RULE, presaleTerms } from '../../app/models/withdrawal.mjs';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

// Páginas estáticas em dist/client; a loja e o sitemap são renderizados pelo servidor (dist/server).
const dist = resolve('dist/client');
const requiredRoutes = [
  'index.html',
  'inicio/2/index.html',
  'como-funciona/index.html',
  '404.html',
  'radar/index.html',
  'registro/index.html',
  'privacidade/index.html',
  'termos/index.html',
  'contato/index.html',
  'projetos/index.html',
  'admin/index.html',
  'acesso/index.html',
  'llms.txt',
  'robots.txt',
  'manifest.json',
  'icones/favicon-48.png',
  'icones/apple-180.png',
  'icones/app-512.png',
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

function verifyPublicBrand(file, text) {
  const spelling = text.match(/\bROGPE\b|\bROGP(?:\s|&nbsp;)/);
  if (spelling) throw new Error(`${file.slice(dist.length + 1)}: grafia pública em maiúsculas (${spelling[0].trim()}).`);
}

const htmlFiles = walk(dist).filter((file) => file.endsWith('.html'));
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const publicText = html
    .replace(/<!--[\s\S]*?-->|<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (_, attrs, body) =>
      attrs.includes('type="application/ld+json"') ? `\n${body}\n` : '')
    .replace(/<\/?[a-z][^>]*>/gi, (tag) => {
      const labels = [...tag.matchAll(/\s(?:aria-label|alt|title|placeholder|content)="([^"]*)"/g)];
      return ` ${labels.map(([, value]) => value).join('\n')} `;
    });
  verifyPublicBrand(file, publicText);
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

const llms = join(dist, 'llms.txt');
const manifest = join(dist, 'manifest.json');
const { name, short_name, description } = JSON.parse(readFileSync(manifest, 'utf8'));
verifyPublicBrand(llms, readFileSync(llms, 'utf8'));
verifyPublicBrand(manifest, [name, short_name, description].join('\n'));

// Quem vende: razão social, CNPJ, endereço e e-mail aparecem nos termos, na privacidade e no rodapé de todas as páginas.
const vendedor = JSON.parse(readFileSync('config/vendedor.json', 'utf8'));
for (const [arquivo, vezes] of [['index.html', 1], ['termos/index.html', 2], ['privacidade/index.html', 2]]) {
  const html = readFileSync(join(dist, arquivo), 'utf8');
  for (const dado of Object.values(vendedor)) if (html.split(dado).length - 1 < vezes) throw new Error(`${arquivo}: falta o dado do vendedor (${dado}).`);
}

// O prazo de desistência dos termos é o de config/desistencia.json.
const termos = readFileSync(join(dist, 'termos/index.html'), 'utf8'), prevenda = presaleTerms();
if (!termos.includes(`até ${RULE.dias} dias depois do pagamento`)) throw new Error('termos: prazo geral de desistência diferente da configuração.');
if (prevenda ? !termos.includes(prevenda) : termos.includes('Na pré-venda, você pode desistir')) throw new Error('termos: prazo da pré-venda diferente da configuração.');

// As duas páginas iniciais. A segunda é servida em / para parte das visitas; por isso o endereço canônico é a raiz.
for (const [arquivo, v, proprios] of [['index.html', '1', ['data-etapas']], ['inicio/2/index.html', '2', ['data-course-tabs']]]) {
  const homeHtml = readFileSync(join(dist, arquivo), 'utf8');
  // Scripts compartilhados entre páginas saem em arquivos /_astro/. A verificação inclui os scripts que a home carrega.
  const homeScripts = [...homeHtml.matchAll(/src="(\/_astro\/[^"]+\.js)"/g)].map((m) => readFileSync(join(dist, m[1]), 'utf8'));
  const home = [homeHtml, ...homeScripts].join('\n');
  if (!home.includes('href="https://www.instagram.com/rogplabs/"')) throw new Error(`${arquivo}: canal oficial do Instagram ausente.`);
  for (const expected of [`data-v="${v}"`, 'rel="canonical" href="https://rogplabs.rogpe.tech/"', 'Tecnologia que a gente testa junto', 'id="cursos"', 'id="fila"', 'data-exemplo="codigo"', 'data-exemplo="negocios"', 'data-exemplo="conta"', 'data-request-form', 'data-waitlist-form', '/api/fila', ...proprios]) {
    if (!home.includes(expected)) throw new Error(`${arquivo}: conteúdo essencial ausente (${expected}).`);
  }
  // As duas saem em /: um noindex em qualquer uma tiraria a página inicial da busca.
  if (/noindex/i.test(homeHtml)) throw new Error(`${arquivo}: a página inicial não pode sair com noindex.`);
  for (const [, endereco] of homeHtml.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (!/^(\/|#|https?:|mailto:)/.test(endereco)) throw new Error(`${arquivo}: endereço relativo (${endereco}). A página é servida em mais de um caminho.`);
  }
}

// Os nomes de trabalho das propostas de layout não aparecem em nada que o público recebe, nem data de abertura de venda.
const nomesInternos = /linha de teste|mecanismo|cartaz|bancada|caderno de evid[eê]ncias|pr[eé]via\b/i;
const letras = /(?:[Vv]ers[aã]o|[Dd]ire[cç][aã]o|[Ll]ayout)[ _-][ABC]\b/;
const dataDeVenda = /(?:venda|compra)[^.<]{0,60}\babrem? (?:em|dia|no dia)\b|27\/12\/2026/i;
const servidos = [...walk(dist), ...walk(resolve('dist/server'))].filter((file) => /\.(?:html|css|m?js|json|svg|txt|xml|map)$/.test(file));
for (const file of servidos) {
  const nome = file.slice(resolve('dist').length + 1);
  const texto = readFileSync(file, 'utf8');
  for (const regra of [nomesInternos, letras, ...(file.startsWith(dist) ? [dataDeVenda] : [])]) {
    const achado = nome.match(regra) ?? texto.match(regra);
    if (achado) throw new Error(`${nome}: texto interno ou data de venda no site ("${achado[0]}").`);
  }
}

if (!existsSync(resolve('dist/server/entry.mjs'))) throw new Error('Build não gerou o handler do servidor (dist/server/entry.mjs).');

console.log(`Verificação concluída: ${htmlFiles.length} páginas HTML, rotas, links internos, SEO, handler do servidor.`);
