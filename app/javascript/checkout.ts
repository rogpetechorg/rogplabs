// Compra: valida os dados, gera a cobrança e mostra uma etapa por vez (app/views/pages/recursos/[id]/comprar.astro).
import { diaCurto, diasAte, diaLongo } from '../helpers/datas';
import { cleanDocument, formatDocument, validCpfCnpj } from '../helpers/documento.mjs';
import { firstVisit, track } from './attribution';

export const PENDING_KEY = 'rogplabs:pedido';
// Produtos pagos neste navegador: só os ids, sem o segredo do pedido, para não repetir a cobrança por engano.
const BOUGHT_KEY = 'rogplabs:comprados';
const bought = (): string[] => { try { const saved = JSON.parse(localStorage.getItem(BOUGHT_KEY) || '[]'); return Array.isArray(saved) ? saved : []; } catch { return []; } };
const rememberBought = (produto: string) => { try { localStorage.setItem(BOUGHT_KEY, JSON.stringify([...new Set([...bought(), produto])])); } catch { /* armazenamento indisponível */ } };
// `desde`: quando o Pix começou a ser gerado, para a espera não recomeçar do zero se a página recarregar.
type Pending = { pedido: string; segredo: string; produto: string; desde?: number };
type Order = { estado: string; metodo?: string; repetir?: boolean; semCobranca?: boolean; testeFechado?: boolean; semPagamento?: boolean; desistenciaAte?: string; pix?: { imagem: string; copiaECola: string; vence?: string }; invoiceUrl?: string } | null;

const one = <T extends Element>(root: ParentNode, sel: string): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Elemento ausente: ${sel}`);
  return el;
};

// Pagamento cheio ou sem resposta: o mesmo pedido volta sozinho depois do prazo pedido, com um atraso sorteado
// para os compradores não voltarem todos juntos. Depois de dez minutos, o comprador decide quando tentar.
const RETRY_LIMIT_MS = 600000, SPREAD_MS = 10000, SLOW_MS = 5000;

// A cobrança Pix pode nascer sem o QR Code, que chega segundos depois na mesma cobrança.
const QR_POLL_MS = 5000, QR_SLOW_MS = 60000;
const awaitingQr = (order: Order) => order?.estado === 'aguardando' && order.metodo === 'pix' && !order.pix;

const messages: Record<string, string> = {
  sem_conexao: 'Sem conexão. Seus dados continuam aqui. Tente de novo quando a rede voltar.',
  pagamento_indisponivel: 'O pagamento está fora do ar agora. Seus dados continuam no formulário. Tente de novo em alguns minutos.',
  pagamento_falhou: 'A cobrança não foi aceita. Confira o CPF ou CNPJ e tente de novo.',
  pagamento_tente_mesmo_pedido: 'O pagamento ainda está em processamento. Tente de novo com os mesmos dados.',
  email_indisponivel: 'O envio de e-mail está fora do ar agora. Tente de novo em alguns minutos.',
  email_falhou: 'Não conseguimos enviar o e-mail. Tente de novo em alguns minutos.',
  produto_indisponivel: 'Este recurso não está disponível no momento.',
  pagamento_na_vez: 'O pagamento está com muitos pedidos agora. Seu pedido está guardado e vamos tentar de novo sozinhos. Nada foi cobrado. Deixe esta página aberta.',
  pagamento_demorando: 'Ainda estamos gerando a cobrança. Isso pode levar mais de um minuto. Deixe esta página aberta.',
  sem_resposta: 'Não recebemos a resposta do pagamento. Clique de novo: vamos continuar o mesmo pedido, sem gerar outra cobrança.',
  pedido_existente: 'O pedido anterior não pode continuar com estes dados. Confira o formulário e clique de novo para fazer outro.',
  pedido_vencido: 'O prazo deste pedido passou antes de a cobrança ser criada. Nada foi cobrado. Clique de novo para gerar outra.',
  teste_fechado: 'O teste está fechado agora. Nada foi cobrado. Tente de novo depois.',
  rate_limited: 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.',
};

export function wireCopy(root: ParentNode = document) {
  root.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
    if (button.dataset.wired) return; button.dataset.wired = '1';
    const label = button.textContent;
    button.addEventListener('click', async () => {
      const target = document.querySelector<HTMLInputElement | HTMLElement>(button.dataset.copy ?? '');
      const text = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ? target.value : target?.textContent ?? '';
      try { await navigator.clipboard.writeText(text); button.textContent = 'Copiado'; } catch { if (target instanceof HTMLInputElement) target.select(); button.textContent = 'Selecione e copie'; }
      setTimeout(() => { button.textContent = label; }, 2400);
    });
  });
}

// Em segundo plano o navegador atrasa os temporizadores. Ao voltar para a aba, conta só o que ainda falta: consulta vencida sai na hora.
const pause = (ms: number) => new Promise<void>((done) => {
  const due = Date.now() + ms;
  const finish = () => { clearTimeout(timer); document.removeEventListener('visibilitychange', wake); done(); };
  const wake = () => { if (!document.hidden) { clearTimeout(timer); timer = window.setTimeout(finish, Math.max(0, due - Date.now())); } };
  let timer = window.setTimeout(finish, ms);
  document.addEventListener('visibilitychange', wake);
});

export async function pollOrder(pending: Pending, onState: (state: string, data: Order) => void) {
  let delay = 3000, noQr = false;
  for (let i = 0; i < 200; i++) {
    try {
      const response = await fetch(`/api/pedidos/${pending.pedido}`, { headers: { 'x-pedido-segredo': pending.segredo }, credentials: 'same-origin' });
      if (response.status === 404) { localStorage.removeItem(PENDING_KEY); onState('perdido', null); return; }
      if (!response.ok) throw new Error('consulta_indisponivel');
      const data = await response.json();
      noQr = awaitingQr(data);
      if (data.estado === 'pago') rememberBought(pending.produto);
      onState(data.estado, data);
      if (data.repetir) return;
      if (!['aguardando', 'processando', 'em_revisao'].includes(data.estado)) { localStorage.removeItem(PENDING_KEY); return; }
    } catch { onState('offline', null); }
    await pause(noQr ? QR_POLL_MS : delay);
    if (!noQr) delay = Math.min(delay * 1.15, 15000);
  }
  onState('pausado', null);
}

// Máscara enquanto digita: o cursor fica depois do mesmo número de letras e dígitos em que estava.
function wireDocument(input: HTMLInputElement, letters: HTMLButtonElement | null) {
  input.addEventListener('input', () => {
    const typed = cleanDocument(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
    input.value = formatDocument(input.value);
    let at = 0;
    for (let seen = 0; at < input.value.length && seen < typed; at++) if (/[0-9A-Z]/.test(input.value[at])) seen++;
    if (document.activeElement === input) input.setSelectionRange(at, at);
  });
  // O teclado do celular abre nos números, que servem para quase todo mundo.
  letters?.addEventListener('click', () => { input.inputMode = 'text'; letters.hidden = true; input.focus(); });
}

type Step = 'dados' | 'gerando' | 'pix' | 'card' | 'vencido' | 'conferencia' | 'encerrado' | 'comprado' | 'paid';
const PHOTOS: Partial<Record<Step, string>> = { gerando: 'pix', pix: 'pix', card: 'pix', conferencia: 'espera', vencido: 'fim', encerrado: 'fim' };

export function mountCheckout(root: HTMLElement) {
  const found = root.querySelector<HTMLFormElement>('[data-checkout-form]');
  if (!found) return; // venda fechada: a página só tem o link da lista
  const form = found;
  const free = root.dataset.gratuito === 'true';
  const produto = root.dataset.produto ?? '';
  const message = one<HTMLElement>(form, '[data-checkout-message]');
  const button = one<HTMLButtonElement>(form, 'button[type="submit"]');
  let label = button.textContent;
  let key = crypto.randomUUID();
  const newPossession = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  let secret = newPossession();
  // Pedido encerrado sem cobrança: o próximo envio nasce com outra chave.
  const renew = () => {
    try { localStorage.removeItem(PENDING_KEY); } catch { /* armazenamento indisponível */ }
    key = crypto.randomUUID(); secret = newPossession();
  };
  let following = false;
  let resend: (() => void) | undefined; // reenvia os dados deste envio enquanto a página estiver aberta
  wireCopy(root);

  const say = (text: string, error = false) => { message.toggleAttribute('data-erro', error); message.textContent = text; };
  const showError = (name: string, text: string) => {
    const el = form.querySelector<HTMLElement>(`[data-error="${name}"]`), input = form.querySelector<HTMLInputElement>(`[name="${name}"]`);
    if (el) { el.textContent = text; el.hidden = !text; }
    if (text) input?.setAttribute('aria-invalid', 'true'); else input?.removeAttribute('aria-invalid');
    return input;
  };
  const showErrors = (fields: Record<string, string>) => {
    form.querySelectorAll<HTMLElement>('[data-error]').forEach((el) => { showError(el.dataset.error ?? '', ''); });
    const inputs = Object.entries(fields).map(([name, text]) => showError(name, text));
    inputs.find(Boolean)?.focus();
  };

  const validate = () => {
    const data = new FormData(form); const errors: Record<string, string> = {};
    const email = String(data.get('email') || '').trim(), doc = cleanDocument(data.get('cpfCnpj'));
    if (!free && String(data.get('nome') || '').trim().length < 3) errors.nome = 'Informe seu nome completo';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Informe um e-mail válido, como nome@exemplo.com';
    if (!free && !validCpfCnpj(doc)) errors.cpfCnpj = doc.length === 11 || doc.length === 14 ? 'Este número não confere. Veja se algum dígito foi trocado' : 'Informe os 11 números do CPF ou as 14 posições do CNPJ';
    if (!data.get('aceite')) errors.aceite = free ? 'Autorize o envio do link por e-mail' : 'Confirme que leu os termos de compra';
    return errors;
  };
  // Ao sair do campo, aponta o que foi preenchido errado. O erro some assim que o campo fica certo.
  form.addEventListener('focusout', ({ target }) => {
    if (!(target instanceof HTMLInputElement) || target.type === 'checkbox' || !target.value.trim()) return;
    showError(target.name, validate()[target.name] ?? '');
  });
  form.addEventListener('input', ({ target }) => {
    if (target instanceof HTMLInputElement && target.hasAttribute('aria-invalid') && !validate()[target.name]) showError(target.name, '');
  });
  const doc = form.querySelector<HTMLInputElement>('[data-documento]');
  if (doc) wireDocument(doc, form.querySelector<HTMLButtonElement>('[data-letras]'));
  form.addEventListener('change', ({ target }) => {
    if (target instanceof HTMLInputElement && target.name === 'metodo') { label = target.value === 'pix' ? 'Gerar o Pix' : 'Ir para o pagamento'; button.textContent = label; }
  });

  // Região viva fora das etapas que aparecem e somem: o leitor de tela ouve cada mudança uma vez.
  const notice = one<HTMLElement>(root, '[data-pagamento-aviso]');
  const write = (el: Element, text: string) => { if (el.textContent !== text) el.textContent = text; };
  const box = (step: Step) => root.querySelector<HTMLElement>(`[data-${step}]`);
  const steps: Step[] = ['dados', 'gerando', 'pix', 'card', 'vencido', 'conferencia', 'encerrado', 'comprado', 'paid'];
  let current: Step = 'dados';
  let submitted = false; // o envio desabilita o botão, e o foco cai no corpo da página
  // O foco só acompanha a troca se estava no que sumiu. Quem está lendo outra parte da página não é puxado.
  const show = (step: Step) => {
    if (step === current) return;
    const active = document.activeElement;
    const lost = Boolean(box(current)?.contains(active)) || (submitted && active === document.body);
    submitted = false; current = step;
    for (const name of steps) { const el = box(name); if (el) el.hidden = name !== step; }
    one<HTMLElement>(root, '[data-folha]').hidden = step === 'paid';
    const photo = PHOTOS[step] ?? 'dados';
    root.querySelectorAll<HTMLElement>('[data-foto]').forEach((el) => { el.hidden = el.dataset.foto !== photo; });
    if (lost) { scrollTo({ top: 0 }); box(step)?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }); }
  };

  const network = one<HTMLElement>(root, '[data-rede]'), check = one<HTMLButtonElement>(network, '[data-conferir]');
  const warn = (text = '', retry = false) => { network.hidden = !text; check.hidden = !retry; write(one(network, '[data-rede-texto]'), text); if (text) write(notice, text); };

  const follow = (pending: Pending, data: Order, state = data?.estado ?? 'perdido') => {
    const renderMaking = (title: string, text: string, { moving = true, help = false } = {}) => {
      const making = one<HTMLElement>(root, '[data-gerando]');
      write(one(making, '[data-gerando-titulo]'), title); write(one(making, '[data-gerando-texto]'), text);
      making.toggleAttribute('data-parado', !moving);
      one<HTMLElement>(making, '[data-gerando-ajuda]').hidden = !help;
      write(notice, `${title}. ${text}`);
    };
    const end = (title: string, text: string) => {
      write(one(root, '[data-encerrado-titulo]'), title); write(one(root, '[data-encerrado-texto]'), text);
      show('encerrado'); write(notice, `${title}. ${text}`);
    };
    const slow = () => Boolean(pending.desde && Date.now() - pending.desde >= QR_SLOW_MS);
    const renderPayment = (order: Order) => {
      if (order?.pix) {
        one<HTMLImageElement>(root, '[data-pix-img]').src = `data:image/png;base64,${order.pix.imagem}`;
        one<HTMLInputElement>(root, '[data-pix-code]').value = order.pix.copiaECola;
        // Data do calendário, sem hora: passar por Date mostraria o dia anterior no fuso do Brasil.
        const due = order.pix.vence, left = due ? diasAte(due) : 0;
        const day = left === 0 ? 'hoje, ' : left === 1 ? 'amanhã, ' : '';
        write(one(root, '[data-pix-vence]'), due ? `Vale até o fim de ${day}${due.split('-').reverse().join('/')}.` : '');
        if (current !== 'pix') { show('pix'); write(notice, 'O QR Code do Pix está pronto. Pague pelo QR Code ou pelo Pix copia e cola.'); }
      } else if (awaitingQr(order) || (order?.estado === 'processando' && order.metodo === 'pix')) {
        if (current === 'pix') return; // o QR Code já mostrado continua valendo
        if (!pending.desde) {
          pending.desde = Date.now();
          try { localStorage.setItem(PENDING_KEY, JSON.stringify(pending)); } catch { /* segue sem retomada */ }
        }
        show('gerando');
        if (!slow()) renderMaking('Estamos gerando o seu Pix', 'O QR Code aparece aqui sozinho, em geral em até 20 segundos.');
        else renderMaking('O seu Pix está demorando', 'Seu pedido está guardado e nada foi cobrado. Continuamos tentando, e o QR Code aparece aqui sozinho.', { help: true });
      } else if (order?.invoiceUrl && order.metodo !== 'pix') {
        one<HTMLAnchorElement>(root, '[data-card-link]').href = order.invoiceUrl;
        show('card');
      } else if (current === 'dados') say('Estamos processando a cobrança. Esta página muda sozinha.');
    };
    const paid = (order: Order) => {
      const name = String(new FormData(form).get('nome') || '').trim().split(/\s+/)[0];
      write(one(root, '[data-pago-nome]'), name ? `, ${name}` : '');
      // O prazo mostrado é o do pedido, não o da página.
      const limit = order?.desistenciaAte, last = root.querySelector<HTMLTimeElement>('[data-paid] [data-datas-fim]');
      if (limit && last) { last.dateTime = limit; last.title = diaLongo(limit); write(last, diaCurto(limit)); }
      show('paid'); write(notice, 'Pagamento confirmado');
    };
    const update = (state: string, order: Order) => {
      if (state !== 'offline' && state !== 'pausado') warn();
      if (state === 'pago') paid(order);
      else if (order?.repetir && resend) { const again = resend; resend = undefined; following = false; again(); }
      else if (order?.repetir) { show('dados'); say(messages.pagamento_tente_mesmo_pedido); }
      else if (state === 'em_revisao') { show('conferencia'); write(notice, 'Estamos conferindo o seu pagamento. Não pague de novo.'); }
      else if (state === 'offline') warn('Sem conexão. Continuamos verificando quando a rede voltar.');
      else if (state === 'pausado') warn('Paramos de conferir esta cobrança.', true);
      else if (state === 'processando' || state === 'aguardando') renderPayment(order);
      else if (state === 'vencido') { show('vencido'); write(notice, 'Este Pix venceu. Nada foi cobrado.'); }
      else if (state === 'estornado') end('O valor foi devolvido', 'Esta compra foi encerrada. Se quiser, compre de novo.');
      else if (order?.semPagamento) end('O pagamento foi cancelado', 'Nada foi cobrado. Se foi sem querer, recomece agora.');
      else end('Esta cobrança não vale mais', 'Se você já pagou, não pague de novo: fale com a gente. Se não pagou, recomece agora.');
    };
    const start = () => { following = true; warn(); void pollOrder(pending, update).finally(() => { following = false; }); };
    check.onclick = start;
    update(state, data);
    if (!data?.repetir) start();
  };

  // Vencido ou encerrado: outro pedido, com os mesmos dados se eles ainda estiverem na página.
  root.querySelectorAll<HTMLButtonElement>('[data-recomecar]').forEach((el) => { el.addEventListener('click', () => {
    renew(); submitted = false;
    const ready = !Object.keys(validate()).length;
    show('dados');
    if (ready) form.requestSubmit(); else say('Preencha seus dados para gerar outro Pix.');
  }); });
  // Já pago neste navegador: leva à área do cliente em vez de oferecer outra cobrança.
  root.querySelector('[data-outra-compra]')?.addEventListener('click', () => { show('dados'); });

  // Retoma uma cobrança aberta neste navegador.
  try {
    const saved = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null') as Pending | null;
    if (saved?.produto === produto) {
      key = saved.pedido; secret = saved.segredo;
      following = true;
      void fetch(`/api/pedidos/${saved.pedido}`, { headers: { 'x-pedido-segredo': saved.segredo } })
        .then(async r => {
          following = false;
          if (r.ok) {
            const data = await r.json();
            if (!data.semCobranca) { follow(saved, data); return; }
          } else if (r.status !== 404) { follow(saved, null, 'offline'); return; }
          renew();
        }).catch(() => { follow(saved, null, 'offline'); }); // continua o pedido guardado em vez de abrir espaço para outro
    } else if (!free && bought().includes(produto)) show('comprado');
  } catch { /* armazenamento indisponível */ }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled || following) return;
    const errors = validate();
    if (Object.keys(errors).length) { showErrors(errors); say(''); return; }
    showErrors({});
    const data = new FormData(form);
    const payload: Record<string, unknown> = { produto, email: String(data.get('email')).trim(), aceite: true, atribuicao: firstVisit() };
    if (!free) Object.assign(payload, { nome: String(data.get('nome')).trim(), cpfCnpj: cleanDocument(data.get('cpfCnpj')), metodo: data.get('metodo') });
    if (!free) track('checkout_started', { form: 'checkout', offer: produto });
    void place(payload, Date.now() + RETRY_LIMIT_MS);
  });

  async function place(payload: Record<string, unknown>, until: number) {
    button.disabled = true; button.textContent = free ? 'Enviando…' : 'Gerando…';
    say('');
    let slow = 0;
    try {
      if (!free) {
        try { localStorage.setItem(PENDING_KEY, JSON.stringify({ pedido: key, segredo: secret, produto })); } catch { /* armazenamento indisponível */ }
      }
      const send = () => fetch('/api/pedidos', { method: 'POST', headers: { 'content-type': 'application/json', 'x-idempotency-key': key, 'x-pedido-segredo': secret }, body: JSON.stringify(payload) });
      if (!free) slow = window.setTimeout(() => { say(messages.pagamento_demorando); }, SLOW_MS);
      let response = await send();
      let result = await response.json().catch(() => ({}));
      let queued = false;
      while (Date.now() < until && ((response.ok && result.repetir && result.aguardar) || (queued && response.status === 429))) {
        queued = true; clearTimeout(slow);
        say(messages.pagamento_na_vez); button.textContent = 'Aguardando a vez…';
        const wait = (result.aguardar ?? 30) * 1000 + Math.random() * SPREAD_MS;
        await new Promise((resolve) => setTimeout(resolve, wait));
        response = await send();
        result = await response.json().catch(() => ({}));
      }
      clearTimeout(slow);
      say('');
      if (response.status === 422 && result.campos) {
        if (result.error === 'documento_recusado') renew(); // o pedido acabou ali: a correção vai em outro
        button.disabled = false; showErrors(result.campos); return;
      }
      if (!response.ok) {
        // Erro do proxy ou inesperado não prova nada: a cobrança pode já existir, e só a mesma chave a encontra.
        const unknown = response.status >= 500 || result.error === 'bad_request';
        say(messages[result.error] ?? (unknown ? messages.sem_resposta : 'Não foi possível concluir agora. Seus dados continuam no formulário. Tente de novo.'), true);
        if (response.status === 409 && result.error === 'pedido_existente') renew();
        return;
      }
      if (result.semCobranca) { renew(); say(result.testeFechado ? messages.teste_fechado : messages.pedido_vencido); return; }
      if (free) { form.reset(); say('Enviamos o link de acesso. Confira sua caixa de entrada e o spam.'); key = crypto.randomUUID(); return; }
      const pending = { pedido: result.pedido, segredo: result.segredo, produto };
      try { localStorage.setItem(PENDING_KEY, JSON.stringify(pending)); } catch { /* segue sem retomada */ }
      resend = Date.now() < until ? () => { void place(payload, until); } : undefined;
      submitted = true;
      follow(pending, result);
    } catch {
      say(messages.sem_conexao, true);
    } finally { clearTimeout(slow); button.disabled = false; button.textContent = label; }
  }
}
