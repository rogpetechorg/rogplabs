import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { renderSitemap } from '../lib/sitemap';

export const GET: APIRoute = async ({ site }) => {
  const base = site ?? new URL('https://rogplabs.rogpe.tech');
  const radar = await getCollection('radar');
  const records = await getCollection('registro', ({ data }) => !data.draft);
  const staticPaths = ['/', '/radar/', '/registro/', '/projetos/', '/contato/', '/clinica/', '/privacidade/', '/termos/'];
  const entries = [
    ...staticPaths.map((path) => ({ path })),
    ...radar.map((item) => ({ path: `/radar/${item.id}/`, modified: item.data.updatedAt })),
    ...records.map((item) => ({ path: `/registro/${item.id}/`, modified: item.data.publishedAt })),
  ];
  return new Response(renderSitemap(entries, base), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
