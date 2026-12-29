// Cabeçalho: troca de tema e menu do celular.
// O site abre no claro para todo mundo. O escuro é escolha da pessoa e fica guardado neste navegador.
const KEY = 'rogplabs_tema';
const scheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');

function apply(dark: boolean) {
  if (scheme) scheme.content = dark ? 'dark' : 'light';
  const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (bar) bar.content = dark ? '#121214' : '#ffffff';
}

document.querySelector('[data-tema]')?.addEventListener('click', () => {
  const dark = scheme?.content !== 'dark';
  try { if (dark) localStorage.setItem(KEY, 'dark'); else localStorage.removeItem(KEY); } catch { /* Sem armazenamento, vale só nesta página. */ }
  apply(dark);
});
addEventListener('storage', (event) => { if (event.key === KEY || event.key === null) apply(event.newValue === 'dark'); });

const menu = document.querySelector<HTMLDetailsElement>('.mobile-menu');
menu?.addEventListener('click', (event) => { if ((event.target as Element).closest('nav a')) menu.open = false; });
// O toque fora do menu cai no próprio botão (.mobile-menu summary::before), que fecha e fica com o foco.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !menu?.open) return;
  menu.open = false;
  menu.querySelector('summary')?.focus();
});
