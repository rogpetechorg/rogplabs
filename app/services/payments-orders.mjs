import { keyFor } from '../../lib/tokens.mjs';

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

export function createPaymentsOrders({ client, store, grants, outbox, locked, funnel }) {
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
    if (order.paymentEffect === 'restaurar') await grants.grant(order.email, order.produto, order.id);
    else if (order.paymentEffect === 'conceder') {
      await grants.grant(order.email, order.produto, order.id);
      await outbox.enqueue('payments.entrega', order.id);
      await funnel.emit('payment_confirmed', order.id, {
        form: 'checkout', offer: order.produto, campaign: order.atribuicao?.utm_campaign?.toLowerCase(),
      }, `/recursos/${order.produto}/`, { recover: true });
    } else await grants.revoke(order.email, order.produto, order.id);
    return save({ ...order, paymentEffect: undefined });
  }

  async function flagReview(order, data) {
    return save({
      ...order, estado: order.paidAt ? order.estado : 'em_revisao', paymentReview: true, paymentIssue: 'conciliacao_pendente',
      chargeId: order.chargeId ?? data.charge_id,
      pix: undefined, invoiceUrl: undefined,
    });
  }

  async function apply(order, data, { event = false, reconciled = false } = {}) {
    order = await finish(order);
    const { status, sequence } = data;
    if (sequence < (order.paymentSequence ?? 0) || order.paymentStatus === 'refunded') return order;
    if (event && sequence <= (order.paymentSequence ?? 0)) return order;
    if (data.review_required && !held.has(status) && status !== 'refunded') return flagReview(order, data);
    if (held.has(order.paymentStatus) && !held.has(status) && status !== 'refunded' &&
      (!reconciled || !paid.has(status) || sequence <= order.paymentSequence)) return order;
    if (order.paidAt && (open.has(status) || states.get(status) === 'processando' || status === 'failed')) return order;
    const previousRefund = order.refundedCents ?? 0;
    const refunded = data.refunded_amount_cents ?? previousRefund;
    const refundConflict = refunded < previousRefund;
    if (refundConflict) {
      await audit(order, 'total_estornado_regressivo');
      if (!held.has(status)) return flagReview(order, data);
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

  async function read(order, expectedChargeId) {
    if (!client) return { order, status: 0 };
    const { status, data } = await client.charge(order.id);
    if (status !== 200) {
      if (status === 404 && order.chargeAttempted && !order.chargeId) {
        order = await save({ ...order, paymentIssue: 'emissao_nao_encontrada' });
      }
      return { order, status };
    }
    if (!matches(order, data)) { await audit(order, 'consulta_incompativel'); return { order, status: 422 }; }
    if (expectedChargeId && data.charge_id !== expectedChargeId) {
      await audit(order, 'cobranca_incompativel');
      return { order, status: 422 };
    }
    return { order: await apply(order, data, { reconciled: true }), status };
  }

  return {
    available: Boolean(client),
    // O controller já tem o lock do pedido. A consulta nunca repete a emissão.
    async issue(order, buyer) {
      if (!client) return { order, status: 503 };
      if (order.estado === 'falhou') return { order, status: 502 };
      if (order.chargeId && order.estado !== 'processando') return { order, status: 200 };
      if (order.chargeAttempted) {
        const found = await read(order);
        if (found.status === 200) return { ...found, status: found.order.estado === 'processando' ? 202 : 200 };
        if (found.status !== 404) return { order, status: 202 };
      }
      if (!order.customerLinked) {
        const result = await client.customer(order.customerRef, buyer);
        if (![200, 201].includes(result.status) || result.data?.customer_ref !== order.customerRef || result.data.status !== 'linked') {
          const rejected = [409, 422].includes(result.status);
          order = await save({ ...order, paymentIssue: 'vinculo_cliente', ...(rejected && { estado: 'falhou' }) });
          return { order, status: rejected ? 502 : 503 };
        }
        order = await save({ ...order, customerLinked: true });
      }
      order = await save({ ...order, chargeAttempted: true });
      const { status, data } = await client.issue(order);
      if ([200, 201, 202].includes(status) && matches(order, data)) return { order: await apply(order, data), status };
      if ([409, 422].includes(status)) {
        await audit(order, 'emissao_recusada');
        return { order: await save({ ...order, estado: 'falhou', paymentIssue: 'emissao_recusada' }), status: 502 };
      }
      return { order: await save({ ...order, paymentIssue: 'emissao_incerta' }), status: 202 };
    },

    async reconcile(id) {
      return lock(id, async () => {
        let order = await finish(await store.get('orders', id));
        if (!order.chargeAttempted || order.paymentStatus === 'refunded' ||
          Date.now() - Date.parse(order.checkedAt || '') < 5000) return order;
        order = await save({ ...order, checkedAt: new Date().toISOString() });
        return (await read(order)).order;
      });
    },

    async receive(id, input) {
      return lock(id, async () => {
        let order = await store.get('orders', id);
        if (!owner(order)) {
          await audit({ id }, order ? 'emissor_incompativel' : 'pedido_desconhecido');
          return 422;
        }
        const status = typeof input.type === 'string' ? input.type.replace(/^charge\./, '') : '';
        const data = { ...input, status };
        if (input.version !== 1 || typeof input.event_id !== 'string' || !input.event_id || input.event_id.length > 200 ||
          typeof input.occurred_at !== 'string' || !input.occurred_at.endsWith('Z') || !Number.isFinite(Date.parse(input.occurred_at)) ||
          !eventTypes.has(status) || input.type !== `charge.${status}` || input.sequence < 1 || !matches(order, data)) {
          const reason = order.valor !== input.amount_cents || input.currency !== 'BRL' ? 'valor_ou_moeda_incompativel'
            : order.chargeId && order.chargeId !== input.charge_id ? 'cobranca_incompativel' : 'evento_incompativel';
          await audit(order, reason);
          if (client) {
            const found = await client.charge(id);
            if (found.status === 200 && !matches(order, found.data)) await audit(order, 'consulta_incompativel');
          }
          return 422;
        }
        order = await finish(order);
        if (input.sequence <= (order.paymentSequence ?? 0) || input.event_id === order.paymentEventId ||
          order.paymentStatus === 'refunded') return 204;
        if (order.chargeId && status === 'disputed') {
          await apply(order, data, { event: true });
          return 204;
        }
        if (!order.chargeId || input.sequence > (order.paymentSequence ?? 0) + 1 ||
          (held.has(order.paymentStatus) && (paid.has(status) || status === 'partially_refunded'))) {
          const found = await read(order, input.charge_id);
          if (found.status === 422) return 422;
          return found.status === 200 && found.order.paymentSequence >= input.sequence ? 204 : 503;
        }
        await apply(order, data, { event: true });
        return 204;
      });
    },

    async recover() {
      for await (const order of store.records('orders')) {
        if (!owner(order) || !(order.paymentEffect || needsSuspension(order))) continue;
        await lock(order.id, async () => {
          let current = await store.get('orders', order.id);
          if (needsSuspension(current)) current = await save({ ...current, paymentSuspended: true, paymentEffect: 'revogar' });
          await finish(current);
        });
      }
    },
  };
}
