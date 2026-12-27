// Exemplos dos cursos. Cada animação roda uma vez, em até 5 segundos, quando o exemplo aparece, e para no estado final.
import { dividirConta, preverEstoque } from '../helpers/exemplos';

const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const relogios = new WeakMap<HTMLElement, number[]>();

function roteiro(root: HTMLElement, cenas: [number, () => void][]) {
  for (const id of relogios.get(root) ?? []) clearTimeout(id);
  relogios.set(root, cenas.map(([quando, cena]) => window.setTimeout(cena, quando)));
}

function codigo(root: HTMLElement) {
  const pedido = root.querySelector<HTMLElement>('[data-pedido]');
  if (!pedido) return null;
  const texto = pedido.textContent ?? '';
  // O trecho ainda não digitado ocupa o lugar dele, para a página não mudar de altura.
  const resto = document.createElement('span');
  resto.style.visibility = 'hidden';
  const mostra = (etapa: number, letras = texto.length) => {
    root.dataset.etapa = String(etapa);
    resto.textContent = texto.slice(letras);
    pedido.replaceChildren(texto.slice(0, letras), resto);
  };
  return () => {
    if (calmo.matches) return mostra(4);
    mostra(0, 0);
    const letras = [...texto].map((_, i): [number, () => void] => [20 * (i + 1), () => mostra(0, i + 1)]);
    roteiro(root, [...letras, [1500, () => mostra(1)], [2100, () => mostra(2)], [3700, () => mostra(3)], [4800, () => mostra(4)]]);
  };
}

function negocios(root: HTMLElement) {
  const botoes = [...root.querySelectorAll<HTMLButtonElement>('button[data-caso]')];
  const paineis = [...root.querySelectorAll<HTMLElement>('[data-painel]')];
  const originais = paineis.map((painel) => [...painel.querySelectorAll<HTMLElement>('[data-conteudo]')].at(-1)?.textContent ?? '');
  let atual = 0;

  const abre = (painel: HTMLElement, arquivo: number) => {
    painel.querySelectorAll<HTMLElement>('[data-conteudo]').forEach((pre, i) => { pre.hidden = i !== arquivo; });
    painel.querySelectorAll('[data-arquivo]').forEach((botao, i) => { botao.setAttribute('aria-pressed', String(i === arquivo)); });
  };
  const limpa = (indice: number) => {
    const painel = paineis[indice];
    const estado = [...painel.querySelectorAll<HTMLElement>('[data-conteudo]')].at(-1);
    if (estado) estado.textContent = originais[indice];
    painel.querySelector<HTMLElement>('[data-proposta]')?.removeAttribute('hidden');
    painel.querySelector<HTMLElement>('[data-decidido]')?.setAttribute('hidden', '');
  };
  const roda = (indice: number) => {
    atual = indice;
    const painel = paineis[indice];
    paineis.forEach((item, i) => { item.hidden = i !== indice; });
    botoes.forEach((botao, i) => { botao.setAttribute('aria-pressed', String(i === indice)); });
    limpa(indice);
    const etapa = (n: number) => { painel.dataset.etapa = String(n); abre(painel, n); };
    if (calmo.matches) return etapa(3);
    etapa(0);
    roteiro(root, [[1200, () => etapa(1)], [2600, () => etapa(2)], [3800, () => etapa(3)]]);
  };
  // Mexer no exemplo encerra a animação no estado final.
  const para = (painel: HTMLElement) => { roteiro(root, []); painel.dataset.etapa = '3'; };

  botoes.forEach((botao, i) => { botao.addEventListener('click', () => roda(i)); });
  paineis.forEach((painel) => {
    painel.querySelectorAll<HTMLElement>('[data-arquivo]').forEach((botao, i) => { botao.addEventListener('click', () => { para(painel); abre(painel, i); }); });
    painel.querySelectorAll<HTMLElement>('[data-decidir]').forEach((botao) => { botao.addEventListener('click', () => {
      const decisao = botao.dataset.decidir ?? '';
      const estado = [...painel.querySelectorAll<HTMLElement>('[data-conteudo]')].at(-1);
      const aviso = painel.querySelector<HTMLElement>('[data-decidido]');
      const proposta = painel.querySelector<HTMLElement>('[data-proposta]');
      if (!estado || !aviso || !proposta) return;
      para(painel);
      estado.textContent = `${(estado.textContent ?? '').replace(/\nPróxima ação.*/, '')}\n`;
      const registro = document.createElement('strong');
      registro.textContent = `Decisão: ${decisao.toLowerCase()},\npor uma pessoa responsável`;
      estado.append(registro);
      abre(painel, 3);
      aviso.textContent = `${decisao}. A decisão ficou registrada em STATE.md.`;
      proposta.hidden = true; aviso.hidden = false; aviso.focus({ preventScroll: true });
    }); });
    painel.querySelector<HTMLInputElement>('[data-cenario]')?.addEventListener('input', (event) => {
      const cenario = preverEstoque(Number((event.target as HTMLInputElement).value));
      para(painel);
      const linha = painel.querySelector('tbody tr:last-child');
      linha?.classList.toggle('alerta', cenario.alerta);
      linha?.querySelectorAll('td').forEach((celula, i) => { celula.textContent = [cenario.vendas, cenario.dura, cenario.comprar][i]; });
      const variacao = painel.querySelector('[data-variacao]'); const achado = painel.querySelector('[data-achado]');
      if (variacao) variacao.textContent = cenario.variacao;
      if (achado) achado.textContent = cenario.conclusao;
    });
  });
  return () => roda(atual);
}

function conta(root: HTMLElement) {
  const campos = [...root.querySelectorAll<HTMLInputElement>('input')];
  root.addEventListener('input', () => {
    const [total, pessoas] = campos.map((campo) => Number(campo.value));
    const resultado = dividirConta(total, pessoas);
    const textos: Record<string, string> = { conta: resultado.conta, pessoas: String(pessoas), cada: resultado.cada };
    root.querySelectorAll<HTMLElement>('[data-mostra]').forEach((el) => { el.textContent = textos[el.dataset.mostra ?? '']; });
    root.querySelectorAll<HTMLElement>('[data-valor]').forEach((el) => { el.textContent = String(el.dataset.valor === 'conta' ? total : pessoas); });
  });
  return null;
}

const tipos: Record<string, (root: HTMLElement) => (() => void) | null> = { codigo, negocios, conta };
const vistos = new WeakMap<Element, () => void>();
const observador = new IntersectionObserver((entradas) => {
  for (const { isIntersecting, target } of entradas) {
    if (!isIntersecting) continue;
    observador.unobserve(target);
    vistos.get(target)?.();
  }
}, { threshold: 0.35 });

for (const root of document.querySelectorAll<HTMLElement>('[data-exemplo]')) {
  const roda = tipos[root.dataset.exemplo ?? '']?.(root);
  if (!roda) continue;
  root.querySelector('[data-rever]')?.addEventListener('click', roda);
  if (calmo.matches) continue;
  vistos.set(root, roda);
  observador.observe(root);
}
