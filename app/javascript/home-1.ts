// Abertura: a pergunta passa por escopo, teste e decisão. O primeiro teste falha e volta ao escopo.
// Roda uma vez, em menos de 5 segundos, e termina no estado que a página já traz pronto.
const lista = document.querySelector<HTMLElement>('[data-etapas]');
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (lista && !calmo) {
  const itens = [...lista.querySelectorAll('li')];
  const textos = itens.map((item) => item.querySelector('p') as HTMLElement);
  const finais = textos.map((texto) => texto.textContent ?? '');
  const ponto = document.createElement('i');
  ponto.className = 'etapas-ponto';
  ponto.setAttribute('aria-hidden', 'true');
  const centro = (item: HTMLElement) => ({ x: item.offsetLeft + 27, y: item.offsetTop + 26 });

  // etapa, texto e estado de cada parada
  const paradas: [number, string, string?][] = [
    [0, finais[0]], [1, 'Uma mudança pequena'], [2, 'Falhou. Volta ao escopo', 'falhou'], [1, finais[1]], [2, finais[2], 'passou'], [3, finais[3], 'passou'],
  ];
  const chega = (indice: number) => {
    const [etapa, texto, estado] = paradas[indice];
    itens.forEach((item, i) => { item.toggleAttribute('data-aqui', i === etapa); });
    textos[etapa].textContent = texto;
    if (estado) itens[etapa].dataset.estado = estado; else delete itens[etapa].dataset.estado;
  };

  const roda = async () => {
    for (const i of [1, 2, 3]) { textos[i].textContent = 'Aguardando'; delete itens[i].dataset.estado; }
    lista.append(ponto);
    chega(0);
    for (let i = 1; i < paradas.length; i += 1) {
      const de = centro(itens[paradas[i - 1][0]]); const ate = centro(itens[paradas[i][0]]);
      await ponto.animate([{ translate: `${de.x}px ${de.y}px` }, { translate: `${ate.x}px ${ate.y}px` }], { duration: 420, delay: 480, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both' }).finished;
      chega(i);
    }
    ponto.remove();
  };
  new IntersectionObserver((entradas, observador) => {
    if (!entradas.some((entrada) => entrada.isIntersecting)) return;
    observador.disconnect();
    void roda();
  }, { threshold: 0.5 }).observe(lista);
}
