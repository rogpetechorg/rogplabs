// Passo a passo da tarefa: mostra um passo por vez e destaca as pastas que ele usa.
const raiz = document.querySelector<HTMLElement>('[data-passos]');

if (raiz) {
  const botoes = [...raiz.querySelectorAll<HTMLButtonElement>('[data-passo]')];
  const paineis = [...raiz.querySelectorAll<HTMLElement>('[data-painel]')];
  const pastas = [...raiz.querySelectorAll<HTMLElement>('[data-pasta]')];
  const voltar = raiz.querySelector('[data-voltar]') as HTMLButtonElement;
  const seguir = raiz.querySelector('[data-seguir]') as HTMLButtonElement;
  let atual = 0;

  const abre = (indice: number, foco = false) => {
    atual = indice;
    paineis.forEach((painel, i) => { painel.hidden = i !== indice; });
    botoes.forEach((botao, i) => { if (i === indice) botao.setAttribute('aria-current', 'step'); else botao.removeAttribute('aria-current'); });
    for (const pasta of pastas) pasta.classList.toggle('usada', (pasta.dataset.uso ?? '').split(' ').includes(String(indice)));
    voltar.disabled = indice === 0;
    seguir.textContent = indice === paineis.length - 1 ? 'Ver de novo' : 'Próximo passo';
    if (foco) paineis[indice].querySelector('h3')?.focus({ preventScroll: true });
  };

  botoes.forEach((botao, i) => { botao.addEventListener('click', () => abre(i)); });
  voltar.addEventListener('click', () => abre(atual - 1, true));
  seguir.addEventListener('click', () => abre((atual + 1) % paineis.length, true));
}
