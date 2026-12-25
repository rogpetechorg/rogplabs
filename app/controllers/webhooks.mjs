// Webhooks recebidos.
// Asaas: autenticado pelo token do painel (cabeçalho asaas-access-token), idempotente pelo id do evento.
// Chatwoot: assinado (HMAC do corpo com data), só mensagens recebidas na caixa configurada.
import { createHmac } from 'node:crypto';
import { UUID } from '../../public/measurement-contract.js';
import { HttpError, readJson, readRaw, SECURITY_HEADERS } from '../../lib/http/respond.mjs';
import { keyFor, safeEqual } from '../../lib/tokens.mjs';
import { verifyPaymentEvent } from '../services/payments.mjs';

const SIGNATURE_MINUTES = 5;

export default ({ config, store, orders, paymentOrders, waitlist, audit }) => ({
  async payments({ req, res, json }) {
    const raw = await readRaw(req, 65536);
    const timestamp = req.headers['x-payments-timestamp'];
    const signature = req.headers['x-payments-signature'];
    if (!verifyPaymentEvent(config.payments.webhookSecret, raw, timestamp, signature)) return json(401, { error: 'unauthorized' });
    let input;
    try { input = JSON.parse(raw.toString()); } catch { return json(422, { error: 'evento_invalido' }); }
    if (typeof input?.order_id !== 'string' || !UUID.test(input.order_id)) return json(422, { error: 'evento_invalido' });
    let status;
    try { status = await paymentOrders.receive(input.order_id, input); } catch { status = 503; }
    if (status === 204) { res.writeHead(204, SECURITY_HEADERS); return res.end(); }
    return json(status, { error: status === 503 ? 'conciliacao_pendente' : 'evento_incompativel' });
  },

  async asaas({ req, json }) {
    if (!config.asaas.webhookToken || !safeEqual(req.headers['asaas-access-token'] || '', config.asaas.webhookToken)) return json(401, { error: 'unauthorized' });
    const input = await readJson(req, 262144);
    const payment = input?.payment, orderId = payment?.externalReference;
    if (typeof input?.id === 'string' && input.id.length < 120) {
      const fresh = await store.create('asaasEvents', { id: keyFor('asaas-event', input.id), evento: input.event, pagamento: payment?.id, createdAt: new Date().toISOString() });
      if (!fresh) return json(200, { received: true, duplicate: true });
    }
    if (UUID.test(orderId || '')) {
      const order = await store.get('orders', orderId);
      if (order && (!order.emissor || order.emissor === 'asaas') && order.asaasPaymentId === payment.id) await orders.settle(order, payment.status);
    }
    return json(200, { received: true });
  },

  // Repetir a entrega não muda nada: confirmar e sair são idempotentes na fila.
  async chatwoot({ req, json }) {
    const { secret, inboxId } = config.chatwoot;
    const raw = await readRaw(req, 262144);
    const timestamp = String(req.headers['x-chatwoot-timestamp'] || '');
    const expected = `sha256=${createHmac('sha256', secret).update(`${timestamp}.`).update(raw).digest('hex')}`;
    const recent = Math.abs(Date.now() / 1000 - Number(timestamp)) < SIGNATURE_MINUTES * 60;
    if (!secret || !inboxId || !recent || !safeEqual(req.headers['x-chatwoot-signature'] || '', expected)) return json(401, { error: 'unauthorized' });
    let message;
    try { message = JSON.parse(raw.toString()); } catch { throw new HttpError(400, 'bad_request'); }
    const phone = message?.sender?.phone_number;
    if (message?.event !== 'message_created' || message.message_type !== 'incoming' || message.private || message.inbox?.id !== inboxId || !phone) return json(200, { received: true });
    const result = await waitlist.whatsappMessage(phone, message.content).catch(error => { if (error instanceof HttpError) return {}; throw error; });
    if (result.fila) await audit.log({ nome: 'chatwoot' }, `fila.whatsapp.${result.acao}`, result.fila);
    return json(200, { received: true });
  },
});
