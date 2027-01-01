import { keyFor } from '../../lib/tokens.mjs';
import { WRITE_TIMEOUT_MS } from './payments.mjs';

const states = new Map([
  ['processing', 'processando'], ['reconciliation_required', 'processando'], ['pending', 'aguardando'],
  ['overdue', 'vencido'], ['confirmed', 'pago'], ['received', 'pago'], ['canceled', 'cancelado'],
  ['partially_refunded', 'pago'], ['refunded', 'estornado'], ['disputed', 'em_revisao'], ['failed', 'falhou'],
]);
const eventTypes = new Set(['confirmed', 'received', 'partially_refunded', 'refunded', 'disputed', 'canceled']);
const paid = new Set(['confirmed', 'received']);
const held = new Set(['canceled', 'disputed']);
const open = new Set(['pending', 'overdue']);
const chargeId = /^chg_[A-Za-z0-9_-]{1,120}$/;
// Compra de teste recusada pelo Pay antes de gravar: sem janela aberta, limite de compras ou valor alto demais.
const testRefusals = new Set(['test_window_closed', 'test_window_full', 'test_amount_too_high']);
// Cadastro do comprador recusado: formato que o Pay não aceita ou documento que o provedor recusou.
const documentRefusals = new Set(['invalid_request', 'provider_rejected']);
const storeMethods = new Map([['pix', 'pix'], ['credit_card', 'cartao']]);
const SALES_FRESH_MS = 60000, SALES_STALE_MS = 300000;
const restrictive = new Set(['disputed', 'canceled', 'refunded']);

// Emissões simultâneas que o Pay aceita sem atrasar os avisos do Asaas, somando todos os processos da loja.
// O prazo da vaga passa do tempo de espera de uma chamada e é renovado antes de cada uma.
export const EMISSIONS = { max: 10, leaseMs: WRITE_TIMEOUT_MS + 10000 };
const SLOT_WAIT_MS = 20000, RETRY_SECONDS = 5;
// Sem resposta conclusiva: a mesma chamada pode ser repetida.
const temporary = status => status === 0 || status === 429 || status >= 500;

// O Pay recusa cobrança nova com vencimento anterior a hoje em São Paulo.
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(Date.now());
const unsent = order => !order.chargeAttempted && !order.chargeId && !order.paymentReview;
const expired = order => unsent(order) && order.paymentAttempt?.body?.due_date < today();

function hasIdentity(order) {
  const identity = order.paymentIdentity;
  const attempt = order.paymentAttempt;
  return Boolean(identity?.accountRef && identity.productRef && identity.environment && identity.origin &&
    attempt?.key && attempt.body?.expected_account_ref === identity.accountRef && attempt.body.order_id === order.id);
}

function accountMatches(order, data) {
  return hasIdentity(order) && data?.account_ref === order.paymentIdentity.accountRef;
}

function scopeMatches(data, identity) {
  return data?.product_ref === identity.productRef && data.environment === identity.environment;
}

function matches(order, data) {
  if (!data || order.id !== data.order_id || order.valor !== data.amount_cents || data.currency !== 'BRL' ||
    typeof data.charge_id !== 'string' || !chargeId.test(data.charge_id) ||
    (order.chargeId && order.chargeId !== data.charge_id) ||
    !states.has(data.status) || !Number.isSafeInteger(data.sequence) || data.sequence < 0 ||
    (data.review_required !== undefined && typeof data.review_required !== 'boolean')) return false;
  const refunded = data.refunded_amount_cents ?? 0;
  if (!Number.isSafeInteger(refunded) || refunded < 0 || refunded > order.valor) return false;
  if (data.status === 'refunded') return refunded === order.valor;
  if (data.status === 'partially_refunded') return refunded > 0 && refunded < order.valor;
  return refunded < order.valor;
}

function instructions(data, order) {
  const result = {};
  if (!open.has(data.status)) return result;
  try {
    const url = new URL(data.checkout_url);
    if (url.protocol === 'https:' && !url.username && !url.password) result.invoiceUrl = url.href;
  } catch { /* cobrança consultável mesmo sem instruções */ }
  const pix = data.pix;
  if (order.metodo === 'pix' && pix && typeof pix.payload === 'string' && pix.payload &&
    typeof pix.encoded_image === 'string' && pix.encoded_image && /^[A-Za-z0-9+/]+={0,2}$/.test(pix.encoded_image) &&
    typeof pix.expires_at === 'string' && pix.expires_at.endsWith('Z') && Date.parse(pix.expires_at) > Date.now()) {
    result.pix = { copiaECola: pix.payload, imagem: pix.encoded_image, expira: pix.expires_at };
  }
  return result;
}

export function createPaymentsOrders({ client, store, grants, outbox, locked, funnel, slots }) {
  const owner = order => order?.emissor === 'payments';
  const needsSuspension = order => order.paymentStatus === 'disputed' && !order.paymentSuspended;
  const lock = (id, fn) => locked(`order:${id}`, fn);
  const save = async order => { await store.save('orders', order); return order; };

  async function audit(order, reason) {
    await store.create('audit', {
      id: keyFor('payments-divergence', `${order.id}:${reason}`),
      em: new Date().toISOString(), quem: 'servico:payments', acao: 'payments.divergencia', alvo: order.id, detalhe: reason,
    });
  }

  // Estado, sequência e efeitos são um único registro. A reaplicação após falha usa as mesmas chaves.
  async function finish(order) {
    if (!order.paymentEffect) return order;
    if (order.paymentEffect !== 'revogar' && (!hasIdentity(order) || !chargeId.test(order.chargeId ?? '') || order.paymentReview)) {
      return hasIdentity(order) ? order : review(order, 'identidade_ausente');
    }
    if (order.paymentEffect === 'restaurar') await grants.grant(order.email, order.produto, order.id);
    else if (order.paymentEffect === 'conceder') {
      await grants.grant(order.email, order.produto, order.id);
      await outbox.enqueue('payments.entrega', order.id);
      await funnel.emit('payment_confirmed', order.id, {
        form: 'checkout', offer: order.produto, campaign: order.atribuicao?.utm_campaign?.toLowerCase(), version: order.versaoPagina,
      }, `/recursos/${order.produto}/`, { recover: true });
    } else {
      await grants.revoke(order.email, order.produto, order.id);
      if (order.paymentStatus === 'refunded' && order.paidAt) await outbox.enqueue('payments.reembolso', order.id);
    }
    return save({ ...order, paymentEffect: undefined });
  }

  async function review(order, reason, binding = {}) {
    await audit(order, reason);
    return save({
      ...order, ...binding, estado: 'em_revisao', paymentReview: true, paymentIssue: reason,
      pix: undefined, invoiceUrl: undefined,
    });
  }

  async function apply(order, data, { event = false, reconciled = false } = {}) {
    const { status, sequence } = data;
    if (sequence < (order.paymentSequence ?? 0) || order.paymentStatus === 'refunded') return order;
    if (event && sequence <= (order.paymentSequence ?? 0)) return order;
    if (data.review_required && !restrictive.has(status)) {
      return review(order, 'conciliacao_pendente', { chargeId: order.chargeId ?? data.charge_id });
    }
    if (held.has(order.paymentStatus) && !held.has(status) && status !== 'refunded' &&
      (!reconciled || !paid.has(status) || sequence <= order.paymentSequence)) return order;
    if (order.paidAt && (open.has(status) || states.get(status) === 'processando' || status === 'failed')) return order;
    const previousRefund = order.refundedCents ?? 0;
    const refunded = data.refunded_amount_cents ?? previousRefund;
    const refundConflict = refunded < previousRefund;
    if (refundConflict) {
      if (!held.has(status)) return review(order, 'total_estornado_regressivo');
      await audit(order, 'total_estornado_regressivo');
    }
    const now = new Date().toISOString();
    const activate = paid.has(status) && !order.paidAt;
    const reverse = status === 'refunded' || held.has(status);
    const estado = status === 'partially_refunded' && !order.paidAt ? 'em_revisao' : states.get(status);
    const { pix, invoiceUrl, ...current } = order;
    return finish(await save({
      ...current, estado, chargeId: data.charge_id, paymentStatus: status, paymentSequence: sequence,
      refundedCents: Math.max(refunded, previousRefund),
      paymentReview: refundConflict || Boolean(data.review_required) || status === 'disputed' || (status === 'partially_refunded' && !order.paidAt),
      paymentSuspended: status === 'disputed',
      updatedAt: now, paymentIssue: undefined,
      ...(activate && { paidAt: now, paymentEffect: 'conceder' }),
      ...(order.paidAt && held.has(order.paymentStatus) && paid.has(status) && { paymentEffect: 'restaurar' }),
      ...(reverse && { paymentEffect: 'revogar' }),
      ...(event && { paymentEventId: data.event_id }),
      ...instructions(data, order),
    }));
  }

  // Nenhuma cobrança existe para este pedido. A compra recomeça com outro.
  const expire = order => save({ ...order, estado: 'vencido', paymentIssue: 'prazo_sem_cobranca', updatedAt: new Date().toISOString() });

  const closeTest = ({ chargeAttempted, ...order }) => save({ ...order, estado: 'vencido', paymentIssue: 'teste_fechado', updatedAt: new Date().toISOString() });

  const refuseDocument = order => save({ ...order, estado: 'falhou', paymentIssue: 'documento_recusado', updatedAt: new Date().toISOString() });

  // Falha temporária ou falta de vaga: o pedido fica como estava e o navegador reenvia depois de `wait` segundos.
  const later = (order, wait = RETRY_SECONDS) => ({ order, status: 202, wait });

  // O Pay não conhece a tentativa: repetir a mesma chave e o mesmo corpo não cria uma segunda cobrança.
  const release = ({ chargeAttempted, paymentReview, paymentIssue, ...order }) => save({ ...order, estado: 'processando' });

  function clientMatches(identity) {
    return client?.origin === identity.origin && client.identity?.productRef === identity.productRef &&
      client.identity.environment === identity.environment;
  }

  async function read(order, event) {
    const reject = async (reason, status = 503) => ({ order: await review(order, reason), status });
    if (!hasIdentity(order)) return reject('identidade_ausente');
    const expected = order.paymentIdentity;
    if (!clientMatches(expected)) return reject('rota_incompativel');
    const profile = await client.account();
    if (profile.limited) return { order, status: 429 };
    if (profile.status !== 200 || !scopeMatches(profile.data, expected)) return reject('escopo_incompativel');

    let expectedId = order.chargeId;
    if (!expectedId) {
      if (!order.chargeAttempted) return reject('tentativa_ausente');
      const proof = await client.verify(order.paymentAttempt);
      if (proof.limited) return { order, status: 429 };
      if (proof.status === 404 && proof.data?.code === 'not_found' && !event && !order.chargeRefused) return { order: await release(order), status: 404 };
      if (proof.status !== 200) return reject('tentativa_nao_comprovada');
      if (proof.data?.attempt_verified !== true || proof.data.order_id !== order.id ||
        typeof proof.data.charge_id !== 'string' || !chargeId.test(proof.data.charge_id) ||
        !accountMatches(order, proof.data)) return reject('prova_incompativel', 422);
      expectedId = proof.data.charge_id;
    }
    if (event && event.charge_id !== expectedId) return reject('cobranca_incompativel', 422);

    const { status, data, limited } = await client.charge(order.id);
    if (limited) return { order, status: 429 };
    if (status !== 200) return reject('consulta_indisponivel');
    if (!accountMatches(order, data)) return reject('conta_incompativel', 422);
    if (!matches(order, data) || data.charge_id !== expectedId) return reject('consulta_incompativel', 422);
    if (event && data.sequence < event.sequence) return reject('evento_nao_conciliado');
    return { order: await apply(order, data, { reconciled: true }), status };
  }

  // Uma vaga cobre do cadastro do cliente até a resposta da cobrança.
  async function emit(order, buyer, slot) {
    const expected = order.paymentIdentity;
    if (!order.customerLinked) {
      const link = await client.customer(order.customerRef, buyer, expected.accountRef);
      if (temporary(link.status)) return { ...later(order, link.retryAfter), busy: link.status === 0 };
      const { status, data } = link;
      // Documento recusado: nada foi cobrado, e a referência recusada não serve de novo. A compra recomeça com outro pedido.
      if (status === 422 && documentRefusals.has(data?.code)) return { order: await refuseDocument(order), status: 422 };
      if (status === 409 || !accountMatches(order, data) || data.customer_ref !== order.customerRef) {
        const reason = data?.code === 'account_mismatch' || (data?.account_ref && data.account_ref !== expected.accountRef)
          ? 'conta_incompativel' : 'vinculo_cliente';
        return { order: await review(order, reason), status: 202 };
      }
      if (status === 202 && ['processing', 'reconciliation_required'].includes(data.status)) return later(order);
      if (![200, 201].includes(status) || data.status !== 'linked') {
        return { order: await review(order, 'vinculo_cliente'), status: 202 };
      }
      order = await save({ ...order, customerLinked: true, customerAccountRef: expected.accountRef });
    }
    slot.renew();
    order = await save({ ...order, chargeAttempted: true });
    const reply = await client.issue(order.paymentAttempt);
    // Nada foi gravado no Pay: desfaz a marca de envio para repetir a mesma chave e o mesmo corpo.
    if (reply.limited) return later(await save({ ...order, chargeAttempted: undefined }), reply.retryAfter);
    const { status, data } = reply;
    // O dia virou entre a conferência e o envio. O Pay valida o vencimento antes de gravar.
    const refusedDate = { ...order, chargeAttempted: undefined };
    if (status === 422 && data?.code === 'invalid_request' && expired(refusedDate)) return { order: await expire(refusedDate), status: 202 };
    if (order.teste && [409, 422].includes(status) && testRefusals.has(data?.code)) return { order: await closeTest(order), status: 202 };
    if ([200, 201, 202].includes(status) && matches(order, data) && accountMatches(order, data)) {
      return { order: await apply(order, data), status };
    }
    const reason = status === 409 && data?.code === 'account_mismatch' ? 'conta_incompativel' : 'emissao_incerta';
    // Recusa definitiva não volta a ser enviada. Sem resposta conclusiva, a próxima consulta passa por /verify.
    return { order: await review(order, reason, { chargeRefused: !temporary(status) }), status: 202, busy: status === 0 };
  }

  // Métodos que a conta esperada aceita agora. Vazio fecha a compra na loja.
  // Só a primeira consulta espera a rede. As outras respondem com o último resultado e atualizam em segundo plano.
  // Queda do Pay mantém a última resposta boa por cinco minutos.
  let sales = { methods: [], checkedAt: 0, okAt: 0 }, checking;
  async function refresh() {
    const { status, data } = await client.account();
    const checkedAt = Date.now();
    if (temporary(status)) { sales = { ...sales, checkedAt }; return; }
    const open = status === 200 && data?.available === true && data.account_ref === client.identity.accountRef && scopeMatches(data, client.identity);
    const allowed = open && Array.isArray(data.allowed_methods) ? data.allowed_methods : [];
    sales = { methods: [...storeMethods].filter(([ref]) => allowed.includes(ref)).map(([, name]) => name), checkedAt, okAt: checkedAt };
  }
  async function methods() {
    if (!client?.identity) return [];
    if (Date.now() - sales.checkedAt >= SALES_FRESH_MS) {
      checking ??= refresh().finally(() => { checking = undefined; });
      if (!sales.checkedAt) await checking;
    }
    return Date.now() - sales.okAt < SALES_STALE_MS ? sales.methods : [];
  }

  return {
    methods,
    available: Boolean(client?.identity),
    intent(order) {
      return {
        paymentIdentity: client.identity,
        paymentAttempt: {
          key: `rogplabs-${order.id}`,
          body: {
            order_id: order.id, amount_cents: order.valor, currency: 'BRL',
            method: order.metodo === 'pix' ? 'pix' : 'credit_card', customer_ref: order.customerRef, due_date: order.dueDate,
            expected_account_ref: client.identity.accountRef,
            // Só na compra do produto de teste. Nas outras o campo não existe: o Pay recusa `false`.
            ...(order.teste === true && { test: true }),
          },
        },
      };
    },

    // O pedido e a identidade do POST já existem no armazenamento protegido pelo lock.
    async issue(order, buyer) {
      if (order.chargeAttempted || order.chargeId) {
        const found = await read(order);
        if (found.status === 404) return later(found.order);
        return { order: found.order, status: found.status === 200 && found.order.estado !== 'processando' ? 200 : 202 };
      }
      if (order.paymentIssue === 'documento_recusado') return { order, status: 422 };
      if (order.paymentReview || order.estado === 'vencido') return { order, status: 202 };
      if (expired(order)) return { order: await expire(order), status: 202 };
      if (!hasIdentity(order) || order.paymentAttempt.body.customer_ref !== order.customerRef) {
        return { order: await review(order, 'identidade_ausente'), status: 202 };
      }
      const expected = order.paymentIdentity;
      if (order.customerLinked && order.customerAccountRef !== expected.accountRef) {
        return { order: await review(order, 'vinculo_cliente_sem_prova'), status: 202 };
      }
      if (!clientMatches(expected)) return { order: await review(order, 'rota_incompativel'), status: 202 };
      const account = await client.account();
      if (temporary(account.status)) return later(order, account.retryAfter);
      if (account.status !== 200 || account.data?.available !== true ||
        account.data.account_ref !== expected.accountRef || !scopeMatches(account.data, expected)) {
        return { order: await review(order, 'conta_indisponivel_ou_divergente'), status: 202 };
      }
      const slot = await slots.acquire(order.id, SLOT_WAIT_MS);
      if (!slot) return later(order);
      // Sem resposta, o Pay ainda pode estar trabalhando nesta compra: a vaga só se libera no fim do prazo.
      let result;
      try { result = await emit(order, buyer, slot); return result; } finally { if (!result?.busy) slot.release(); }
    },

    async reconcile(id) {
      return lock(id, async () => {
        let order = await store.get('orders', id);
        if (order.paymentEffect === 'revogar') order = await finish(order);
        if (order.estado === 'processando' && expired(order)) return expire(order);
        if ((!order.chargeAttempted && !order.chargeId) || order.paymentStatus === 'refunded' ||
          Date.now() - Date.parse(order.checkedAt || '') < 5000) return order;
        order = await save({ ...order, checkedAt: new Date().toISOString() });
        return (await read(order)).order;
      });
    },

    async receive(id, input) {
      return lock(id, async () => {
        const order = await store.get('orders', id);
        if (!owner(order)) {
          await audit({ id }, order ? 'emissor_incompativel' : 'pedido_desconhecido');
          return 422;
        }
        const status = typeof input.type === 'string' ? input.type.replace(/^charge\./, '') : '';
        const data = { ...input, status };
        if (input.version !== 1 || typeof input.event_id !== 'string' || !input.event_id || input.event_id.length > 200 ||
          typeof input.occurred_at !== 'string' || !input.occurred_at.endsWith('Z') || !Number.isFinite(Date.parse(input.occurred_at)) ||
          !eventTypes.has(status) || input.type !== `charge.${status}` || input.sequence < 1 || !matches(order, data)) {
          await audit(order, 'evento_incompativel');
          return 422;
        }
        if (input.account_ref !== undefined && !accountMatches(order, input)) {
          await review(order, 'conta_incompativel');
          return 422;
        }
        if (order.paymentStatus === 'refunded' || input.sequence < (order.paymentSequence ?? 0)) return 204;
        if (input.sequence === order.paymentSequence && !order.paymentEffect) return 204;
        if (order.chargeId && restrictive.has(status) && input.sequence > (order.paymentSequence ?? 0)) {
          await apply(order, data, { event: true });
          return 204;
        }
        const found = await read(order, input);
        if (found.status === 422) return 422;
        return found.status === 200 && found.order.paymentSequence >= input.sequence ? 204 : 503;
      });
    },

    async recover() {
      for await (const order of store.records('orders')) {
        if (!owner(order) || !(order.paymentEffect || needsSuspension(order))) continue;
        await lock(order.id, async () => {
          let current = await store.get('orders', order.id);
          if (needsSuspension(current)) current = await save({ ...current, paymentSuspended: true, paymentEffect: 'revogar' });
          if (current.paymentEffect === 'revogar' || !hasIdentity(current)) await finish(current);
          else if (current.paymentEffect && !current.paymentReview) await read(current);
        });
      }
    },
  };
}
