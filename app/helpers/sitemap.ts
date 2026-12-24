export interface SitemapEntry {
  path: string;
  modified?: Date;
}

const XML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);
}

function element(name: string, content: string): string {
  return ['<', name, '>', content, '</', name, '>'].join('');
}

export function renderSitemap(entries: SitemapEntry[], base: URL): string {
  const urls = entries.map(({ path, modified }) => {
    const loc = element('loc', escapeXml(new URL(path, base).href));
    const lastmod = modified ? element('lastmod', modified.toISOString().slice(0, 10)) : '';
    return element('url', loc + lastmod);
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls.join(''),
    '</urlset>',
  ].join('');
}
