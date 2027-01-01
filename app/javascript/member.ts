// Área do cliente: entrada por link, painel, aula, recibo, devolução e o guia da primeira visita.
// O endereço diz a tela: #inicio, #aula/<recurso>/<número>, #recibo/<pedido> e #devolucao/<pedido>.
import { agenda } from '../helpers/agenda';
import { cursos } from '../helpers/cursos';
import { diaCurto, diaLongo, diaMedio, diasAte, hojeEmBrasilia } from '../helpers/datas';
import { type Foto, foto } from '../helpers/fotos';
import { PENDING_KEY, pollOrder, wireCopy } from './checkout';
import { mountGuide } from './guide';

interface Aula { titulo: string; video: string; duracao?: string; resumo?: string }
interface Prompt { titulo: string; uso?: string; texto: string }
interface Arquivo { titulo: string; url: string }
interface Recurso {
  id: string; titulo: string; tipo: string; tipoLabel?: string; desde: string; inicio?: string | null;
  conteudo: { aulas: Aula[]; prompts: Prompt[]; arquivos: Arquivo[] } | null;
}
interface Compra { pedido: string; produto: string; titulo: string; valor: number; metodo: string; estado: string; pagoEm: string; desistenciaAte: string; regraDesistencia: string; podeDevolver: boolean; devolucaoPedidaEm?: string }
interface Conta { email: string; nome: string | null; escopo: string; produtos: Recurso[]; compras: Compra[] }

const PROGRESS_KEY = 'rogplabs_aulas_concluidas';
const readProgress = (): Record<string, string[]> => { try { return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}'); } catch { return {}; } };
const writeProgress = (value: Record<string, string[]>) => { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(value)); } catch { /* Sem armazenamento, o progresso vale até recarregar. */ } };
const preco = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = (instante: string) => hojeEmBrasilia(Date.parse(instante));
const numerico = (data: string) => data.split('-').reverse().join('/');
const postJson = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props); node.append(...children); return node;
}
// A foto do primeiro curso é a maior da tela: vem antes das outras, que esperam a rolagem chegar perto.
function imagem(nome: Foto, alt: string, sizes: string, pos?: string, prioridade = false) {
  const { src, srcset, width, height } = foto(nome);
  const img = el('img', { alt, sizes, width, height, decoding: 'async', ...(prioridade ? { fetchPriority: 'high' } : { loading: 'lazy' }) });
  img.srcset = srcset; img.src = src; if (pos) img.style.objectPosition = pos;
  return img;
}

export function mountArea(root: HTMLElement) {
  const q = <T extends HTMLElement>(selector: string, base: ParentNode = root): T => {
    const found = base.querySelector<T>(selector);
    if (!found) throw new Error(`Área do cliente sem ${selector}`);
    return found;
  };
  const all = (selector: string) => root.querySelectorAll<HTMLElement>(selector);
  const progress = readProgress();
  const guide = mountGuide(root);
  let conta: Conta | null = null;

  function show(name: string, focus = false) {
    for (const view of all('[data-state]')) view.hidden = view.dataset.state !== name;
    if (name !== 'aula') q('[data-player]').replaceChildren(); // Sair da aula para o vídeo.
    if (name !== 'lista') guide.close();
    if (!focus) return;
    scrollTo(0, 0);
    q(`[data-state="${name}"] h1:not([hidden] h1)`).focus({ preventScroll: true });
  }

  /* Painel */
  function datas(recurso: Recurso, compra?: Compra) {
    if (!recurso.inicio || !compra) return null;
    const hoje = hojeEmBrasilia(), paga = dia(compra.pagoEm), fim = compra.desistenciaAte;
    const ponto = (data: string, texto: string, atual: boolean) => {
      const item = el('li', {}, el('strong', {}, el('time', { dateTime: data, title: diaLongo(data) }, data === hoje ? 'Hoje' : diaCurto(data))), el('span', {}, texto));
      if (data <= hoje) item.dataset.passou = '';
      if (atual) item.setAttribute('aria-current', 'step');
      return item;
    };
    const aberta = hoje >= recurso.inicio;
    // Em ordem de calendário: dá para comprar depois do início, e na regra geral o prazo pode acabar antes dele.
    const pontos: [string, string, boolean][] = [[paga, 'Compra paga', false], [recurso.inicio, 'Primeira aula', !aberta], [fim, 'Último dia para desistir', aberta && hoje <= fim]];
    pontos.sort(([a], [b]) => a.localeCompare(b));
    const lista = el('ol', { className: 'datas' }, ...pontos.map((item) => ponto(...item)));
    lista.dataset.paga = 'true'; lista.setAttribute('aria-label', 'Datas da turma');
    return lista;
  }

  function cartao(recurso: Recurso, compra?: Compra, primeiro = false) {
    const curso = cursos[recurso.id], { conteudo, inicio } = recurso;
    const falta = inicio ? diasAte(inicio) : 0;
    const texto = el('div', { className: 'meu-texto' }, el('h2', {}, recurso.titulo));
    const vistas = conteudo?.aulas.filter((aula) => progress[recurso.id]?.includes(aula.video)).length ?? 0;
    if (conteudo) {
      const { aulas } = conteudo, proxima = aulas.findIndex((aula) => !progress[recurso.id]?.includes(aula.video));
      const numero = Math.max(proxima, 0);
      if (aulas.length) texto.append(el('p', {}, proxima < 0 ? 'Você viu todas as aulas.' : vistas ? `${vistas} de ${aulas.length} aulas vistas.` : 'As aulas já abriram.'));
      texto.append(el('a', { className: 'button button-primary', href: `#aula/${recurso.id}/${numero + 1}` }, aulas.length ? `${vistas && proxima > 0 ? 'Continuar na' : 'Abrir a'} aula ${numero + 1}` : 'Abrir'));
    } else if (inicio && falta > 0) {
      texto.append(el('p', {}, el('strong', {}, falta === 1 ? 'Falta 1 dia' : `Faltam ${falta} dias`), ' para a primeira aula. Ela aparece aqui.'));
      const salvar = el('a', { className: 'button button-primary', href: agenda(recurso.titulo, inicio), download: 'primeira-aula.ics' }, `Pôr ${diaMedio(inicio)} na agenda`);
      texto.append(salvar);
    } else texto.append(el('p', {}, inicio ? 'A turma começou. A primeira aula aparece aqui assim que for liberada.' : 'O conteúdo está em preparação e aparece aqui quando abrir.'));
    const linha = datas(recurso, compra); if (linha) texto.append(linha);
    const box = el('section', { className: 'meu' }); box.dataset.cartao = recurso.id;
    if (curso) box.append(el('figure', {}, imagem(curso.foto, curso.alt, '(max-width: 56rem) 100vw, 52vw', curso.pos, primeiro)));
    box.append(texto); return box;
  }

  function linhasDaCompra(compra: Compra) {
    const linha = (nome: string, href: string, detalhe: string) => el('li', {}, el('a', { href }, nome), el('span', {}, detalhe));
    const devolucao = `#devolucao/${compra.pedido}`;
    const lista = el('ul', { className: 'linhas' }, linha('Recibo', `#recibo/${compra.pedido}`, `${preco(compra.valor)}, ${numerico(dia(compra.pagoEm))}`));
    if (compra.estado === 'estornado') lista.append(linha('Compra devolvida', devolucao, preco(compra.valor)));
    else if (compra.devolucaoPedidaEm) lista.append(linha('Devolução pedida', devolucao, `em ${numerico(dia(compra.devolucaoPedidaEm))}`));
    else if (compra.podeDevolver) lista.append(linha('Pedir devolução', devolucao, `até ${numerico(compra.desistenciaAte)}`));
    else if (compra.estado === 'pago') lista.append(linha('Devolução', devolucao, `prazo até ${numerico(compra.desistenciaAte)}`));
    else lista.append(el('li', {}, 'Pagamento em conferência', el('span', {}, 'fale com a equipe')));
    return lista;
  }

  async function mostrarOutros(meus: Set<string>) {
    const response = await fetch('/api/produtos').catch(() => null);
    if (!response?.ok) return;
    const { produtos } = await response.json() as { produtos: Recurso[] };
    const faltam = produtos.filter((item) => cursos[item.id] && !meus.has(item.id));
    q('[data-outros]').hidden = !faltam.length;
    q('#outros-titulo').textContent = meus.size ? 'Você ainda não tem' : 'Cursos do rogpLabs';
    q('[data-outros] > div').replaceChildren(...faltam.map((item) => {
      const curso = cursos[item.id];
      return el('a', { className: 'capa', href: `/recursos/${item.id}/` }, imagem(curso.foto, '', '(max-width: 56rem) 100vw, 50vw', curso.pos), el('span', {}, el('strong', {}, item.titulo), curso.publico));
    }));
  }

  function painel(data: Conta, focus: boolean) {
    q('[data-ola]').textContent = data.nome ? `Oi, ${data.nome}` : 'Sua área';
    q('[data-escopo]').hidden = data.escopo === 'conta';
    const compraDe = (id: string) => data.compras.find((compra) => compra.produto === id && compra.estado === 'pago');
    q('[data-cartoes]').replaceChildren(...data.produtos.map((recurso, i) => cartao(recurso, compraDe(recurso.id), i === 0)));
    q('[data-compras-bloco]').hidden = !data.compras.length;
    q('#compras-titulo').textContent = data.compras.length > 1 ? 'Suas compras' : 'Sua compra';
    q('[data-compras]').replaceChildren(...data.compras.flatMap((compra) => data.compras.length > 1 || !data.produtos.length ? [el('h3', {}, compra.titulo), linhasDaCompra(compra)] : [linhasDaCompra(compra)]));
    q('[data-guia-abrir]').hidden = !data.produtos.length;
    show('lista', focus);
    if (!data.produtos.length) return;
    const primeiro = data.produtos[0];
    guide.steps([
      { alvo: q('.meu'), titulo: 'Suas aulas ficam aqui', texto: 'Quando você entrar, o curso é a primeira coisa da página.' },
      ...(primeiro.inicio && root.querySelector('.meu .datas') ? [{ alvo: q('.meu .datas'), titulo: primeiro.inicio > hojeEmBrasilia() ? `A turma começa em ${diaMedio(primeiro.inicio)}` : `A turma começou em ${diaMedio(primeiro.inicio)}`, texto: 'As três datas mostram a compra, a primeira aula e o último dia para desistir.' }] : []),
      { alvo: q('[data-ajuda]'), titulo: 'Precisou de ajuda?', texto: 'Chame a equipe no WhatsApp ou por e-mail.' },
    ]);
    guide.first();
  }

  /* Aula */
  function assistir(aula: Aula) {
    // O YouTube só carrega depois do clique.
    q('[data-player]').replaceChildren(el('iframe', { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(aula.video)}?autoplay=1&rel=0`, title: aula.titulo, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen' }));
  }

  function abrirAula(recurso: Recurso, numero: number, focus: boolean) {
    if (!recurso.conteudo) return;
    const { aulas, prompts, arquivos } = recurso.conteudo;
    const aula = aulas[numero - 1], curso = cursos[recurso.id];
    show('aula');
    const player = q('[data-player]'); player.hidden = !aula;
    q('[data-curso]').textContent = aula ? recurso.titulo : 'Sua área';
    q('[data-aula-n]').textContent = aula ? `, aula ${numero} de ${aulas.length}` : '';
    q('[data-aula-titulo]').textContent = aula?.titulo ?? recurso.titulo;
    q('[data-aula-resumo]').textContent = aula?.resumo ?? '';
    q('[data-acoes]').hidden = !aula;
    q('.aula').toggleAttribute('data-sem-video', !aula);
    if (aula) {
      const botao = el('button', { type: 'button', className: 'assistir', onclick: () => assistir(aula) });
      botao.setAttribute('aria-label', `Assistir: ${aula.titulo}`);
      player.replaceChildren(...(curso ? [imagem(curso.foto2, '', '(max-width: 72rem) 100vw, 68rem')] : []), botao);
      const proxima = q<HTMLAnchorElement>('[data-proxima]'); proxima.hidden = numero >= aulas.length; proxima.href = `#aula/${recurso.id}/${numero + 1}`;
      const marcar = q('[data-concluir]');
      const desenhar = () => {
        const vistas = new Set(progress[recurso.id] ?? []), total = aulas.filter((item) => vistas.has(item.video)).length;
        marcar.textContent = vistas.has(aula.video) ? 'Desmarcar aula vista' : 'Marcar como vista';
        q('[data-progresso]').textContent = `${total} de ${aulas.length} ${aulas.length === 1 ? 'aula vista' : 'aulas vistas'}`;
        const barra = q<HTMLProgressElement>('progress'); barra.max = aulas.length; barra.value = total;
        q('[data-aulas]').replaceChildren(...aulas.map((item, i) => {
          const link = el('a', { href: `#aula/${recurso.id}/${i + 1}` }, item.titulo, el('span', {}, [item.duracao, vistas.has(item.video) ? 'vista' : ''].filter(Boolean).join(', ')));
          if (item === aula) link.setAttribute('aria-current', 'true');
          return el('li', {}, link);
        }));
      };
      marcar.onclick = () => {
        const vistas = new Set(progress[recurso.id] ?? []); if (!vistas.delete(aula.video)) vistas.add(aula.video);
        progress[recurso.id] = [...vistas]; writeProgress(progress); desenhar();
      };
      desenhar();
    }
    const bloco = (nome: string, itens: unknown[]) => { q(`[data-bloco="${nome}"]`).hidden = !itens.length; };
    bloco('aulas', aulas); bloco('prompts', prompts); bloco('arquivos', arquivos);
    q('.prompt-list').replaceChildren(...prompts.map((item, i) => {
      const copiar = el('button', { type: 'button', className: 'button button-secondary' }, 'Copiar');
      copiar.dataset.copy = `#prompt-${i}`; copiar.setAttribute('aria-label', `Copiar o prompt ${item.titulo}`);
      return el('div', { className: 'prompt-item' }, el('div', { className: 'prompt-head' }, el('h3', {}, item.titulo), copiar), ...(item.uso ? [el('p', {}, item.uso)] : []), el('pre', { id: `prompt-${i}`, tabIndex: 0 }, item.texto));
    }));
    wireCopy(root);
    q('.arquivo-list').replaceChildren(...arquivos.map((file) => {
      const link = el('a', { href: file.url, download: '' }, 'Baixar'); link.setAttribute('aria-label', `Baixar ${file.titulo}`);
      return el('li', {}, file.titulo, link);
    }));
    if (focus) { scrollTo(0, 0); q('[data-aula-titulo]').focus({ preventScroll: true }); }
  }

  /* Recibo e devolução */
  function abrirRecibo(compra: Compra, focus: boolean) {
    const itens: [string, string][] = [['Recurso', compra.titulo], ['Valor', preco(compra.valor)], ['Pago em', diaLongo(dia(compra.pagoEm))], ['Forma', compra.metodo === 'pix' ? 'Pix' : 'Cartão'], ['E-mail', conta?.email ?? ''], ['Pedido', compra.pedido]];
    if (compra.estado === 'estornado') itens.push(['Situação', 'Compra devolvida']);
    q('[data-recibo]').replaceChildren(...itens.map(([nome, valor]) => el('div', {}, el('dt', {}, nome), el('dd', {}, valor))));
    show('recibo', focus);
  }

  function abrirDevolucao(compra: Compra, focus: boolean) {
    const etapa = compra.estado === 'estornado' ? 'devolvida' : compra.devolucaoPedidaEm ? 'pedida' : compra.podeDevolver ? 'pedir' : 'fora';
    for (const bloco of all('[data-devolucao]')) bloco.hidden = bloco.dataset.devolucao !== etapa;
    const tela = q('[data-state="devolucao"]');
    const escreve = (seletor: string, texto: string) => { for (const item of tela.querySelectorAll(seletor)) item.textContent = texto; };
    escreve('[data-valor]', preco(compra.valor)); escreve('[data-prazo]', diaLongo(compra.desistenciaAte)); escreve('[data-regra]', compra.regraDesistencia); escreve('[data-titulo]', compra.titulo);
    escreve('[data-pedida]', compra.devolucaoPedidaEm ? diaLongo(dia(compra.devolucaoPedidaEm)) : ''); escreve('[data-devolucao-erro]', '');
    const form = q<HTMLFormElement>('[data-devolucao-form]'), botao = q<HTMLButtonElement>('button', form);
    form.onsubmit = async (event) => {
      event.preventDefault(); if (botao.disabled) return;
      botao.disabled = true; botao.textContent = 'Enviando…'; escreve('[data-devolucao-erro]', '');
      const response = await postJson('/api/acesso/devolucao', { pedido: compra.pedido, motivo: new FormData(form).get('motivo') });
      botao.disabled = false; botao.textContent = 'Pedir a devolução';
      if (response?.ok) { Object.assign(compra, await response.json()); form.reset(); abrirDevolucao(compra, true); return; }
      if (response?.status === 401 || response?.status === 409) { await load(); return; }
      escreve('[data-devolucao-erro]', response ? 'Não conseguimos registrar agora. Tente de novo em um minuto.' : 'Sem conexão. Seu texto continua aqui. Tente de novo quando a rede voltar.');
    };
    show('devolucao', focus);
  }

  /* Endereço, sessão e entrada */
  function route(focus = true) {
    if (!conta) return;
    const [tela, id, numero] = location.hash.slice(1).split('/');
    if (location.hash === '#conteudo') return; // Atalho "Pular para o conteúdo".
    if (!conta.produtos.length && !conta.compras.length) { show('vazio', focus); return; }
    const compra = conta.compras.find((item) => item.pedido === id), recurso = conta.produtos.find((item) => item.id === id);
    if (tela === 'aula' && recurso?.conteudo) {
      const total = recurso.conteudo.aulas.length;
      return abrirAula(recurso, Math.min(Math.max(Number.parseInt(numero, 10) || 1, 1), Math.max(total, 1)), focus);
    }
    if (tela === 'recibo' && compra) return abrirRecibo(compra, focus);
    if (tela === 'devolucao' && compra) return abrirDevolucao(compra, focus);
    painel(conta, focus);
  }

  const etapaDaEntrada = (nome: string) => { for (const item of all('[data-entrada]')) item.hidden = item.dataset.entrada !== nome; };
  function entrar() {
    conta = null; etapaDaEntrada('pedir'); show('entrar');
    for (const item of document.querySelectorAll<HTMLElement>('.header-curto [data-sair]')) item.hidden = true;
    for (const item of document.querySelectorAll<HTMLElement>('.header-curto a.header-atalho')) item.hidden = false;
  }

  async function load() {
    const response = await fetch('/api/acesso/eu', { credentials: 'same-origin' }).catch(() => null);
    if (response?.status === 401) return entrar();
    if (!response?.ok) return show('falha');
    conta = await response.json() as Conta;
    for (const item of all('[data-who]')) item.textContent = conta.email;
    for (const item of document.querySelectorAll<HTMLElement>('.header-curto [data-sair]')) item.hidden = false;
    for (const item of document.querySelectorAll<HTMLElement>('.header-curto a.header-atalho')) item.hidden = true;
    route(false);
    void mostrarOutros(new Set(conta.produtos.map((item) => item.id)));
  }

  async function start() {
    const token = new URLSearchParams(location.search).get('entrar');
    if (token) {
      history.replaceState({}, '', '/acesso/');
      const response = await postJson('/api/acesso/entrar', { token });
      if (!response?.ok) {
        const erro = q('[data-entrada-erro]'); erro.hidden = false;
        erro.textContent = response?.status === 401 ? 'Este link expirou ou já foi usado. Peça outro abaixo.' : 'Não conseguimos conferir o link agora. Peça outro abaixo.';
      }
    }
    await load();
    try {
      const pending = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
      if (pending) void pollOrder(pending, (state) => { if (state === 'pago' && !conta?.compras.some((item) => item.pedido === pending.pedido)) void load(); });
    } catch { /* sem armazenamento */ }
  }

  const form = q<HTMLFormElement>('[data-link-form]');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = q<HTMLInputElement>('input', form), erro = q('[data-error="email"]', form), recado = q('[data-link-message]', form), botao = q<HTMLButtonElement>('button', form);
    const email = input.value.trim(), valido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    erro.hidden = valido; erro.textContent = valido ? '' : 'Informe um e-mail válido, como nome@exemplo.com';
    if (valido) input.removeAttribute('aria-invalid'); else { input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    recado.textContent = ''; botao.disabled = true; botao.textContent = 'Enviando…';
    const response = await postJson('/api/acesso/link', { email });
    botao.disabled = false; botao.textContent = 'Receber o link';
    if (response?.status === 202) {
      q('[data-enviado-para]').textContent = email; q('[data-entrada-erro]').hidden = true;
      etapaDaEntrada('enviado'); q('[data-entrada="enviado"] h1').focus(); return;
    }
    recado.textContent = !response ? 'Sem conexão. Tente de novo quando a rede voltar.' : response.status === 503 ? 'O envio de e-mail está fora do ar agora. Tente de novo em alguns minutos.' : 'Não foi possível enviar agora. Tente de novo em um minuto.';
  });
  q('[data-outro-email]').addEventListener('click', () => { etapaDaEntrada('pedir'); q<HTMLInputElement>('input', form).select(); });
  q('[data-tentar]').addEventListener('click', () => { show('carregando'); void load(); });
  q('[data-imprimir]').addEventListener('click', () => print());
  q('[data-guia-abrir]').addEventListener('click', () => guide.open());
  for (const botao of document.querySelectorAll('[data-sair]')) botao.addEventListener('click', async () => { await postJson('/api/acesso/sair', {}); location.href = '/acesso/'; });
  addEventListener('hashchange', () => route());
  // J e K passam as aulas, só com o foco dentro da aula, para não disputar com leitores de tela.
  q('.aula').addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const passo = { j: 1, k: -1 }[event.key.toLowerCase()], [tela, id, numero] = location.hash.slice(1).split('/');
    const destino = passo && Number(numero || 1) + passo;
    if (destino && tela === 'aula' && conta?.produtos.find((item) => item.id === id)?.conteudo?.aulas[destino - 1]) { event.preventDefault(); location.hash = `#aula/${id}/${destino}`; }
  });

  void start();
}
