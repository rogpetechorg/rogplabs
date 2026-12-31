// Guia da primeira visita: aparece uma vez, fecha com o botão ou Esc e abre de novo em "Ver o guia".
interface Passo { alvo: HTMLElement; titulo: string; texto: string }
const KEY = 'rogplabs_guia';

export function mountGuide(root: HTMLElement) {
  const caixa = document.createElement('section');
  caixa.className = 'guia'; caixa.setAttribute('aria-labelledby', 'guia-titulo');
  caixa.innerHTML = '<h2 id="guia-titulo" tabindex="-1"></h2><p></p><div><button type="button"></button><button type="button" aria-label="Fechar o guia">Fechar</button><span></span></div>';
  const [titulo, texto, conta] = caixa.querySelectorAll<HTMLElement>('h2, p, span');
  const [seguir, fechar] = caixa.querySelectorAll('button');
  let passos: Passo[] = [], atual = 0;

  const limpar = () => { for (const alvo of root.querySelectorAll('.guia-alvo')) alvo.classList.remove('guia-alvo'); };
  function close(focus = false) {
    if (!caixa.isConnected) return;
    caixa.remove(); limpar();
    if (focus) root.querySelector<HTMLElement>('[data-guia-abrir]')?.focus();
  }
  function go(indice: number, focus: boolean) {
    limpar(); atual = indice;
    const passo = passos[indice], ultimo = indice === passos.length - 1;
    titulo.textContent = passo.titulo; texto.textContent = passo.texto; conta.textContent = `${indice + 1} de ${passos.length}`;
    seguir.textContent = ultimo ? 'Entendi' : 'Próximo'; fechar.hidden = ultimo;
    passo.alvo.classList.add('guia-alvo'); passo.alvo.after(caixa);
    if (!focus) return;
    titulo.focus({ preventScroll: true });
    caixa.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  seguir.addEventListener('click', () => { if (atual === passos.length - 1) close(true); else go(atual + 1, true); });
  fechar.addEventListener('click', () => close(true));
  root.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(true); });

  return {
    close,
    steps(lista: Passo[]) { close(); passos = lista; },
    open() { if (passos.length) go(0, true); },
    // Sem armazenamento no navegador, o guia não abre sozinho: apareceria em toda visita.
    first() {
      try { if (localStorage.getItem(KEY)) return; localStorage.setItem(KEY, 'visto'); if (!localStorage.getItem(KEY)) return; } catch { return; }
      go(0, false);
    },
  };
}
