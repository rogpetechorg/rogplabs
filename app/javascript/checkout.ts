import { firstVisit, track } from './attribution';

export const PENDING_KEY = 'rogplabs:pedido';
type Pending = { pedido: string; segredo: string; produto: string };
type Order = { estado: string; pix?: { imagem: string; copiaECola: string; expira?: string }; invoiceUrl?: string } | null;

const one = <T extends Element>(root: ParentNode, sel: string): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Elemento ausente: ${sel}`);
  return el;
};

const messages: Record<string, string> = {
  pagamento_indisponivel: 'O pagamento está fora do ar agora. Seus dados continuam no formulário. Tente de novo em alguns minutos.',
  pagamento_falhou: 'O Asaas não aceitou a cobrança. Confira o CPF ou CNPJ e tente de novo.',
  email_indisponivel: 'O envio de e-mail está fora do ar agora. Tente de novo em alguns minutos.',
  email_falhou: 'Não conseguimos enviar o e-mail. Tente de novo em alguns minutos.',
  produto_indisponivel: 'Este recurso não está disponível no momento.',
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

export async function pollOrder(pending: Pending, onState: (state: string, data: Order) => void) {
  let delay = 3000;
  for (let i = 0; i < 200; i++) {
    try {
      const response = await fetch(`/api/pedidos/${pending.pedido}`, { headers: { 'x-pedido-segredo': pending.segredo }, credentials: 'same-origin' });
      if (response.status === 404) { localStorage.removeItem(PENDING_KEY); onState('perdido', null); return; }
      const data = await response.json();
      onState(data.estado, data);
      if (data.estado !== 'aguardando') { localStorage.removeItem(PENDING_KEY); return; }
    } catch { onState('offline', null); }
    await new Promise((resolve) => setTimeout(resolve, delay));
    delay = Math.min(delay * 1.15, 15000);
  }
}

export function mountCheckout(form: HTMLFormElement) {
  const free = form.dataset.gratuito === 'true';
  const produto = form.dataset.produto ?? '';
  const panel = form.parentElement ?? document;
  const message = one<HTMLElement>(form, '[data-checkout-message]');
  const button = one<HTMLButtonElement>(form, 'button[type="submit"]');
  const label = button.textContent;
  let key = crypto.randomUUID();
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

  const follow = (pending: Pending, data: Order) => {
    form.hidden = true;
    const pix = one<HTMLElement>(panel, '[data-pix]'), card = one<HTMLElement>(panel, '[data-card]'), paid = one<HTMLElement>(panel, '[data-paid]');
    if (data?.pix) {
      pix.hidden = false;
      one<HTMLImageElement>(panel, '[data-pix-img]').src = `data:image/png;base64,${data.pix.imagem}`;
      one<HTMLInputElement>(panel, '[data-pix-code]').value = data.pix.copiaECola;
      if (data.pix.expira) one<HTMLElement>(panel, '[data-pix-expira]').textContent = `Válido até ${new Date(data.pix.expira.replace(' ', 'T')).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`;
    } else if (data?.invoiceUrl) {
      card.hidden = false;
      one<HTMLAnchorElement>(panel, '[data-card-link]').href = data.invoiceUrl;
    }
    const statusEls = panel.querySelectorAll<HTMLElement>('[data-pix-status], [data-card-status]');
    void pollOrder(pending, (state) => {
      if (state === 'pago') { pix.hidden = true; card.hidden = true; paid.hidden = false; paid.querySelector<HTMLElement>('a')?.focus(); }
      else if (state === 'offline') statusEls.forEach((el) => { el.textContent = 'Sem conexão. Continuamos verificando quando a rede voltar'; });
      else if (state === 'vencido' || state === 'estornado' || state === 'perdido') statusEls.forEach((el) => { el.textContent = 'Esta cobrança não está mais válida. Recarregue a página para gerar outra'; });
      else statusEls.forEach((el) => { el.textContent = 'Aguardando o pagamento. Esta tela atualiza sozinha'; });
    });
  };

  // Retoma uma cobrança aberta neste navegador.
  try {
    const saved = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null') as Pending | null;
    if (saved?.produto === produto) fetch(`/api/pedidos/${saved.pedido}`, { headers: { 'x-pedido-segredo': saved.segredo } }).then((r) => r.ok ? r.json() : null).then((data) => { if (data && data.estado !== 'vencido') follow(saved, data); else localStorage.removeItem(PENDING_KEY); }).catch(() => {});
  } catch { /* armazenamento indisponível */ }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const errors = validate();
    if (Object.keys(errors).length) { showErrors(errors); message.textContent = ''; return; }
    showErrors({});
    const data = new FormData(form);
    const payload: Record<string, unknown> = { produto, email: String(data.get('email')).trim(), aceite: true, atribuicao: firstVisit() };
    if (!free) Object.assign(payload, { nome: String(data.get('nome')).trim(), cpfCnpj: String(data.get('cpfCnpj')), metodo: data.get('metodo') });
    if (!free) track('checkout_started', { form: 'checkout', offer: produto });
    button.disabled = true; button.textContent = free ? 'Enviando…' : 'Gerando cobrança…';
    message.textContent = '';
    try {
      const response = await fetch('/api/pedidos', { method: 'POST', headers: { 'content-type': 'application/json', 'x-idempotency-key': key }, body: JSON.stringify(payload) });
      const result = await response.json().catch(() => ({}));
      if (response.status === 422 && result.campos) { showErrors(result.campos); return; }
      if (!response.ok) { message.textContent = messages[result.error] ?? 'Não foi possível concluir agora. Seus dados continuam no formulário. Tente de novo.'; key = crypto.randomUUID(); return; }
      if (free) { form.reset(); message.textContent = 'Enviamos o link de acesso. Confira sua caixa de entrada e o spam'; key = crypto.randomUUID(); return; }
      const pending = { pedido: result.pedido, segredo: result.segredo, produto };
      try { localStorage.setItem(PENDING_KEY, JSON.stringify(pending)); } catch { /* segue sem retomada */ }
      follow(pending, result);
    } catch {
      message.textContent = 'Sem conexão com o servidor. Seus dados continuam no formulário. Tente de novo.';
    } finally { button.disabled = false; button.textContent = label; }
  });
}
