import { firstVisit, track } from './attribution';

export const PENDING_KEY = 'rogplabs:pedido';
// Produtos pagos neste navegador: só os ids, sem o segredo do pedido, para não repetir a cobrança por engano.
const BOUGHT_KEY = 'rogplabs:comprados';
const bought = (): string[] => { try { const saved = JSON.parse(localStorage.getItem(BOUGHT_KEY) || '[]'); return Array.isArray(saved) ? saved : []; } catch { return []; } };
const rememberBought = (produto: string) => { try { localStorage.setItem(BOUGHT_KEY, JSON.stringify([...new Set([...bought(), produto])])); } catch { /* armazenamento indisponível */ } };
// `desde`: quando o Pix começou a ser gerado, para a espera não recomeçar do zero se a página recarregar.
type Pending = { pedido: string; segredo: string; produto: string; desde?: number };
type Order = { estado: string; metodo?: string; repetir?: boolean; semCobranca?: boolean; testeFechado?: boolean; semPagamento?: boolean; pix?: { imagem: string; copiaECola: string; vence?: string }; invoiceUrl?: string } | null;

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
    button.addEventListener('click', async () => {
      const target = document.querySelector<HTMLInputElement | HTMLElement>(button.dataset.copy ?? '');
      const text = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ? target.value : target?.textContent ?? '';
      try { await navigator.clipboard.writeText(text); button.textContent = 'Copiado'; } catch { if (target instanceof HTMLInputElement) target.select(); button.textContent = 'Selecione e copie'; }
      setTimeout(() => { button.textContent = 'Copiar'; }, 2400);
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

export function mountCheckout(form: HTMLFormElement) {
  const free = form.dataset.gratuito === 'true';
  const produto = form.dataset.produto ?? '';
  const panel = form.parentElement ?? document;
  const message = one<HTMLElement>(form, '[data-checkout-message]');
  const button = one<HTMLButtonElement>(form, 'button[type="submit"]');
  const label = button.textContent;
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
  wireCopy(panel);

  const showErrors = (fields: Record<string, string>) => {
    form.querySelectorAll<HTMLElement>('[data-error]').forEach((el) => { el.hidden = true; el.textContent = ''; });
    for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid');
    let first: HTMLElement | null = null;
    for (const [name, text] of Object.entries(fields)) {
      const el = form.querySelector<HTMLElement>(`[data-error="${name}"]`);
      if (el) { el.textContent = text; el.hidden = false; }
      const input = form.querySelector<HTMLInputElement>(`[name="${name}"]`);
      input?.setAttribute('aria-invalid', 'true');
      first ??= input;
    }
    first?.focus();
  };

  const validate = () => {
    const data = new FormData(form); const errors: Record<string, string> = {};
    const email = String(data.get('email') || '').trim();
    if (!free && String(data.get('nome') || '').trim().length < 3) errors.nome = 'Informe seu nome completo';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Informe um e-mail válido, como nome@exemplo.com';
    if (!free && !/^\d{11}$|^\d{14}$/.test(String(data.get('cpfCnpj') || '').replace(/\D/g, ''))) errors.cpfCnpj = 'Informe os 11 dígitos do CPF ou os 14 do CNPJ';
    if (!data.get('aceite')) errors.aceite = free ? 'Autorize o envio do link por e-mail' : 'Confirme que leu os termos de compra';
    return errors;
  };

  // Região viva fora das caixas que aparecem e somem: o leitor de tela ouve cada mudança uma vez.
  const notice = one<HTMLElement>(panel, '[data-pagamento-aviso]');
  const write = (el: Element, text: string) => { if (el.textContent !== text) el.textContent = text; };
  let submitted = false; // o envio desabilita o botão, e o foco cai no corpo da página

  const follow = (pending: Pending, data: Order, state = data?.estado ?? 'perdido') => {
    const pix = one<HTMLElement>(panel, '[data-pix]'), card = one<HTMLElement>(panel, '[data-card]'), paid = one<HTMLElement>(panel, '[data-paid]');
    const making = one<HTMLElement>(panel, '[data-gerando]');
    // O foco só acompanha a troca se estava no que sumiu. Quem está lendo outra parte da página não é puxado.
    const show = (box: HTMLElement) => {
      const active = document.activeElement, boxes = [form, making, pix, card, paid];
      const lost = boxes.some((el) => el !== box && !el.hidden && el.contains(active)) || (submitted && active === document.body);
      for (const el of boxes) el.hidden = el !== box;
      submitted = false;
      if (lost) box.focus();
    };
    const renderMaking = (title: string, text: string, { moving = true, help = false } = {}) => {
      write(one(making, '[data-gerando-titulo]'), title); write(one(making, '[data-gerando-texto]'), text);
      making.toggleAttribute('data-parado', !moving);
      one<HTMLElement>(making, '[data-gerando-ajuda]').hidden = !help;
      write(notice, `${title}. ${text}`);
    };
    const slow = () => Boolean(pending.desde && Date.now() - pending.desde >= QR_SLOW_MS);
    const renderPayment = (current: Order) => {
      if (current?.pix) {
        if (pix.hidden) { show(pix); write(notice, 'O QR Code do Pix está pronto. Pague pelo QR Code ou pelo Pix copia e cola.'); }
        one<HTMLImageElement>(panel, '[data-pix-img]').src = `data:image/png;base64,${current.pix.imagem}`;
        one<HTMLInputElement>(panel, '[data-pix-code]').value = current.pix.copiaECola;
        // Data do calendário, sem hora: passar por Date mostraria o dia anterior no fuso do Brasil.
        one<HTMLElement>(panel, '[data-pix-vence]').textContent = current.pix.vence ? `Vence em ${current.pix.vence.split('-').reverse().join('/')}` : '';
      } else if (awaitingQr(current)) {
        if (!pix.hidden) return; // o QR Code já mostrado continua valendo
        if (!pending.desde) {
          pending.desde = Date.now();
          try { localStorage.setItem(PENDING_KEY, JSON.stringify(pending)); } catch { /* segue sem retomada */ }
        }
        if (making.hidden) show(making);
        if (!slow()) renderMaking('Estamos gerando o seu Pix', 'O QR Code aparece aqui sozinho, em geral em até 20 segundos.');
        else renderMaking('O seu Pix está demorando', 'Seu pedido está guardado e nada foi cobrado. Continuamos tentando, e o QR Code aparece aqui sozinho.', { help: true });
      } else if (current?.invoiceUrl && current.metodo !== 'pix') {
        if (card.hidden) show(card);
        one<HTMLAnchorElement>(panel, '[data-card-link]').href = current.invoiceUrl;
      }
    };
    const statusEls = panel.querySelectorAll<HTMLElement>('[data-pix-status], [data-card-status]');
    const update = (state: string, current: Order) => {
      if (state === 'pago') { form.hidden = true; making.hidden = true; pix.hidden = true; card.hidden = true; paid.hidden = false; write(notice, 'Pagamento confirmado'); paid.querySelector<HTMLElement>('a')?.focus(); }
      else if (current?.repetir && resend) { const again = resend; resend = undefined; following = false; again(); }
      else if (current?.repetir) { form.hidden = false; message.textContent = messages.pagamento_tente_mesmo_pedido; }
      else if (state === 'em_revisao') {
        form.hidden = false; making.hidden = true; pix.hidden = true; card.hidden = true; paid.hidden = true;
        message.textContent = 'Seu pedido está em revisão. Esta tela atualiza sozinha.';
      }
      else if (state === 'offline') {
        const text = 'Sem conexão. Continuamos verificando quando a rede voltar';
        if (!form.hidden) message.textContent = text;
        statusEls.forEach((el) => { write(el, text); });
        if (!making.hidden) renderMaking('Estamos gerando o seu Pix', `${text}. Seu pedido está guardado e nada foi cobrado.`, { help: slow() });
      } else if (state === 'processando' || state === 'aguardando') {
        renderPayment(current);
        const text = state === 'processando' ? 'Estamos processando a cobrança. Esta tela atualiza sozinha' : 'Aguardando o pagamento. Esta tela atualiza sozinha';
        if (!form.hidden) message.textContent = text;
        statusEls.forEach((el) => { write(el, text); });
      } else {
        const [title, next] = state === 'pausado'
          ? ['Paramos de conferir esta cobrança', 'Recarregue a página para ver como ela está']
          : current?.semPagamento ? ['Esta cobrança foi cancelada e nada foi cobrado', 'Recarregue a página para gerar outra.']
          : ['Esta cobrança não está mais válida', 'Recarregue a página para gerar outra'];
        if (!form.hidden) message.textContent = `${title}. ${next}`;
        statusEls.forEach((el) => { write(el, `${title}. ${next}`); });
        if (!making.hidden) renderMaking(title, next.replace(/\.?$/, '.'), { moving: false, help: true });
      }
    };
    update(state, data);
    if (data?.repetir) return;
    following = true;
    void pollOrder(pending, update).finally(() => { following = false; });
  };

  // Já pago neste navegador: leva à área do cliente em vez de oferecer outra cobrança. O estorno e a compra para
  // outra pessoa continuam possíveis pelo botão.
  function showBought() {
    const paid = one<HTMLElement>(panel, '[data-paid]');
    const lines = [...paid.querySelectorAll('p')], original = lines.map((line) => line.textContent);
    ['Você já comprou este recurso', 'Abra na área do cliente. Se ela pedir para entrar, use o e-mail da compra.'].forEach((text, i) => { if (lines[i]) lines[i].textContent = text; });
    const again = document.createElement('button');
    again.type = 'button'; again.className = 'button button-secondary'; again.textContent = 'Fazer outra compra';
    again.addEventListener('click', () => { again.remove(); lines.forEach((line, i) => { line.textContent = original[i]; }); paid.hidden = true; form.hidden = false; form.querySelector<HTMLElement>('input')?.focus(); });
    paid.append(again); form.hidden = true; paid.hidden = false;
  }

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
            if (data.estado !== 'vencido') { follow(saved, data); return; }
          } else if (r.status !== 404) { follow(saved, null, 'offline'); return; }
          renew();
        }).catch(() => { follow(saved, null, 'offline'); }); // continua o pedido guardado em vez de abrir espaço para outro
    } else if (!free && bought().includes(produto)) showBought();
  } catch { /* armazenamento indisponível */ }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled || following) return;
    const errors = validate();
    if (Object.keys(errors).length) { showErrors(errors); message.textContent = ''; return; }
    showErrors({});
    const data = new FormData(form);
    const payload: Record<string, unknown> = { produto, email: String(data.get('email')).trim(), aceite: true, atribuicao: firstVisit() };
    if (!free) Object.assign(payload, { nome: String(data.get('nome')).trim(), cpfCnpj: String(data.get('cpfCnpj')), metodo: data.get('metodo') });
    if (!free) track('checkout_started', { form: 'checkout', offer: produto });
    void place(payload, Date.now() + RETRY_LIMIT_MS);
  });

  async function place(payload: Record<string, unknown>, until: number) {
    button.disabled = true; button.textContent = free ? 'Enviando…' : 'Gerando cobrança…';
    message.textContent = '';
    let slow = 0;
    try {
      if (!free) {
        try { localStorage.setItem(PENDING_KEY, JSON.stringify({ pedido: key, segredo: secret, produto })); } catch { /* armazenamento indisponível */ }
      }
      const send = () => fetch('/api/pedidos', { method: 'POST', headers: { 'content-type': 'application/json', 'x-idempotency-key': key, 'x-pedido-segredo': secret }, body: JSON.stringify(payload) });
      if (!free) slow = window.setTimeout(() => { message.textContent = messages.pagamento_demorando; }, SLOW_MS);
      let response = await send();
      let result = await response.json().catch(() => ({}));
      let queued = false;
      while (Date.now() < until && ((response.ok && result.repetir && result.aguardar) || (queued && response.status === 429))) {
        queued = true; clearTimeout(slow);
        message.textContent = messages.pagamento_na_vez; button.textContent = 'Aguardando a vez…';
        const wait = (result.aguardar ?? 30) * 1000 + Math.random() * SPREAD_MS;
        await new Promise((resolve) => setTimeout(resolve, wait));
        response = await send();
        result = await response.json().catch(() => ({}));
      }
      clearTimeout(slow);
      message.textContent = '';
      if (response.status === 422 && result.campos) { showErrors(result.campos); return; }
      if (!response.ok) {
        // Erro do proxy ou inesperado não prova nada: a cobrança pode já existir, e só a mesma chave a encontra.
        const unknown = response.status >= 500 || result.error === 'bad_request';
        message.textContent = messages[result.error] ?? (unknown ? messages.sem_resposta : 'Não foi possível concluir agora. Seus dados continuam no formulário. Tente de novo.');
        if (response.status === 409 && result.error === 'pedido_existente') renew();
        return;
      }
      if (result.semCobranca) { renew(); message.textContent = result.testeFechado ? messages.teste_fechado : messages.pedido_vencido; return; }
      if (free) { form.reset(); message.textContent = 'Enviamos o link de acesso. Confira sua caixa de entrada e o spam'; key = crypto.randomUUID(); return; }
      const pending = { pedido: result.pedido, segredo: result.segredo, produto };
      try { localStorage.setItem(PENDING_KEY, JSON.stringify(pending)); } catch { /* segue sem retomada */ }
      resend = Date.now() < until ? () => { void place(payload, until); } : undefined;
      submitted = true;
      follow(pending, result);
    } catch {
      message.textContent = 'Sem conexão com o servidor. Seus dados continuam no formulário. Tente de novo.';
    } finally { clearTimeout(slow); button.disabled = false; button.textContent = label; }
  }
}
