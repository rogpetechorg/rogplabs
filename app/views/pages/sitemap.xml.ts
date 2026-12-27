import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { renderSitemap } from '../../helpers/sitemap';
import { catalogo } from '../../helpers/catalog';

// Renderizado no servidor para incluir os produtos publicados na hora.
export const prerender = false;

export const GET: APIRoute = async ({ site, locals }) => {
  const publicados = locals.catalogo ? catalogo(locals).produtos.filter((item) => item.estado === 'publicado') : [];
  const base = site ?? new URL('https://rogplabs.rogpe.tech');
  const radar = await getCollection('radar');
  const records = await getCollection('registro', ({ data }) => !data.draft);
  const staticPaths = ['/', '/radar/', '/registro/', '/projetos/', '/como-funciona/', '/contato/', '/privacidade/', '/termos/'];
  const entries = [
    ...staticPaths.map((path) => ({ path })),
    ...radar.map((item) => ({ path: `/radar/${item.id}/`, modified: item.data.updatedAt })),
    ...(publicados.length ? [{ path: '/recursos/' }, ...publicados.map((item) => ({ path: `/recursos/${item.id}/` }))] : []),
    ...records.map((item) => ({ path: `/registro/${item.id}/`, modified: item.data.publishedAt })),
  ];
  return new Response(renderSitemap(entries, base), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
