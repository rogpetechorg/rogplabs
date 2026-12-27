// Atribuição da primeira visita: UTM e código de indicação (?ref=) ficam guardados neste navegador
// até a conversão (fila ou compra) e vão junto com o formulário. Nada é enviado antes disso.
const KEY = 'rogplabs_primeira_visita';
const MAX_AGE_DAYS = 90;
const FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref'] as const;
export type Attribution = Partial<Record<(typeof FIELDS)[number], string>>;

function read(): (Attribution & { em?: number }) | null {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

export function captureFirstVisit(): void {
  const params = new URLSearchParams(location.search);
  const current = read();
  const fresh = current?.em && Date.now() - current.em < MAX_AGE_DAYS * 86400000;
  const found: Attribution = {};
  for (const field of FIELDS) { const value = params.get(field)?.trim(); if (value) found[field] = value.slice(0, 100); }
  if (!Object.keys(found).length) return;
  // Primeira visita vence. Um ref chegado depois completa a atribuição se ainda não havia indicação.
  const next = fresh ? { ...found, ...current, ref: current?.ref || found.ref } : { ...found, em: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Sem armazenamento, segue sem atribuição. */ }
}

// Aba aberta para conferir uma versão da página inicial (public/analytics.js grava a marca): a conversão não é contada.
function inPreview(): boolean {
  if (/^[12]$/.test(new URLSearchParams(location.search).get('versao') ?? '')) return true;
  try { return sessionStorage.getItem('rogplabs_conferencia') === '1'; } catch { return false; }
}

export function firstVisit(): Attribution & { conferencia?: '1' } {
  const saved = read();
  const result: Attribution & { conferencia?: '1' } = inPreview() ? { conferencia: '1' } : {};
  if (!saved?.em || Date.now() - saved.em > MAX_AGE_DAYS * 86400000) return result;
  for (const field of FIELDS) if (saved[field]) result[field] = saved[field];
  return result;
}

// Eventos de funil para a medição (public/analytics.js envia só com consentimento).
export function track(name: string, properties: Record<string, string> = {}): void {
  document.dispatchEvent(new CustomEvent('rogplabs:track', { detail: { name, properties } }));
}
