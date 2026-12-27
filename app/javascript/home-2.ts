// Abertura: o ciclo ler, testar, revisar e mudar. Na primeira volta o teste falha; na segunda, a saída abre.
// Gira sozinho uma vez, em menos de 5 segundos. Depois, só com o controle.
const raiz = document.querySelector<HTMLElement>('[data-ciclo]');

if (raiz) {
  const q = <T extends Element>(seletor: string) => raiz.querySelector(seletor) as T;
  const arcos = raiz.querySelectorAll<SVGElement>('[data-arco]');
  const saida = q<SVGElement>('[data-saida]'); const porta = q<SVGElement>('[data-porta]'); const bola = q<SVGElement>('[data-bola]');
  const volta = q<HTMLElement>('[data-volta]'); const passo = q<HTMLElement>('[data-passo]'); const controle = q<HTMLInputElement>('[data-controle]');
  const limite = (x: number) => Math.max(0, Math.min(1, x));
  const suave = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
  const troca = (el: HTMLElement, texto: string) => { if (el.textContent !== texto) el.textContent = texto; };

  function desenha(t: number) {
    const segunda = t >= 0.7;
    const trecho = segunda ? Math.min(1, (t - 0.7) / 0.18) * 0.25 : t / 0.7;
    const fora = limite((t - 0.88) / 0.12);
    const aberta = segunda ? limite((t - 0.84) / 0.05) : 0;
    const falhou = !segunda && trecho >= 0.23 && trecho < 0.75;
    const angulo = (trecho * 360 - 90) * Math.PI / 180;
    bola.setAttribute('cx', String(fora ? 470 + fora * 205 : 290 + 180 * Math.cos(angulo)));
    bola.setAttribute('cy', String(fora ? 270 : 270 + 180 * Math.sin(angulo)));
    for (const arco of arcos) { arco.setAttribute('stroke-dasharray', `${trecho * 100} 100`); arco.toggleAttribute('data-falhou', falhou); }
    porta.setAttribute('transform', `translate(0 ${-66 * suave(aberta)})`);
    porta.toggleAttribute('data-aberta', aberta > 0);
    saida.setAttribute('stroke-dasharray', `${fora * 100} 100`);
    troca(volta, fora ? 'O teste passou.' : segunda ? 'Segunda volta.' : falhou ? 'O teste falhou.' : 'Primeira volta.');
    troca(passo, fora ? 'Pode entregar' : trecho < 0.2 ? 'Lendo o pedido' : segunda || trecho < 0.32 ? 'Rodando o teste' : trecho < 0.68 ? 'Revisando a falha' : 'Mudando o código');
    controle.value = String(Math.round(t * 1000));
    controle.setAttribute('aria-valuetext', `${volta.textContent} ${passo.textContent}`);
  }

  let girando = false;
  const para = () => { girando = false; };
  controle.addEventListener('input', () => { para(); desenha(Number(controle.value) / 1000); });
  controle.addEventListener('pointerdown', para);

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    new IntersectionObserver((entradas, observador) => {
      if (!entradas.some((entrada) => entrada.isIntersecting)) return;
      observador.disconnect();
      girando = true;
      let inicio = 0;
      const quadro = (agora: number) => {
        if (!girando) return;
        inicio ||= agora;
        const t = limite((agora - inicio) / 4800);
        desenha(t);
        if (t < 1) requestAnimationFrame(quadro);
      };
      requestAnimationFrame(quadro);
    }, { threshold: 0.5 }).observe(raiz);
  }
}
