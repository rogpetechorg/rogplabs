// Cabeçalho: troca de tema e menu do celular.
// O tema segue o sistema. A escolha manual fica neste navegador e some quando volta a coincidir com o sistema.
const KEY = 'rogplabs_tema';
const scheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
const system = matchMedia('(prefers-color-scheme: dark)');

function apply(value: string | null) {
  if (!scheme) return;
  scheme.content = value === 'light' || value === 'dark' ? value : 'light dark';
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = (value ?? meta.dataset.esquema) === 'dark' ? '#19112f' : '#ffffff';
  }
}

document.querySelector('[data-tema]')?.addEventListener('click', () => {
  const current = scheme?.content === 'light dark' ? (system.matches ? 'dark' : 'light') : scheme?.content;
  const next = current === 'dark' ? 'light' : 'dark';
  const saved = next === (system.matches ? 'dark' : 'light') ? null : next;
  try { if (saved) localStorage.setItem(KEY, saved); else localStorage.removeItem(KEY); } catch { /* Sem armazenamento, vale só nesta página. */ }
  apply(saved);
});
addEventListener('storage', (event) => { if (event.key === KEY || event.key === null) apply(event.key ? event.newValue : null); });

const menu = document.querySelector<HTMLDetailsElement>('.mobile-menu');
menu?.addEventListener('click', (event) => { if ((event.target as Element).closest('nav a')) menu.open = false; });
// O toque fora do menu cai no próprio botão (.mobile-menu summary::before), que fecha e fica com o foco.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !menu?.open) return;
  menu.open = false;
  menu.querySelector('summary')?.focus();
});
