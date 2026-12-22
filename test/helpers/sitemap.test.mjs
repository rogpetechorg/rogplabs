import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeXml, renderSitemap } from '../../app/helpers/sitemap.ts';

const base = new URL('https://rogplabs.rogpe.tech');

test('sitemap lists absolute URLs with lastmod only when the entry has a date', () => {
  const xml = renderSitemap([{ path: '/' }, { path: '/radar/item/', modified: new Date('2026-12-01T10:00:00Z') }], base);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.ok(xml.includes('<url><loc>https://rogplabs.rogpe.tech/</loc></url>'));
  assert.ok(xml.includes('<url><loc>https://rogplabs.rogpe.tech/radar/item/</loc><lastmod>2026-12-01</lastmod></url>'));
  assert.ok(xml.endsWith('</urlset>'));
});

test('sitemap escapes XML special characters so an entry cannot inject markup', () => {
  const xml = renderSitemap([{ path: "/busca/?a=1&b=<script>'x'</script>" }], base);
  assert.ok(!xml.includes('<script>'));
  assert.ok(xml.includes('&amp;b='));
  assert.equal(escapeXml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;');
});
