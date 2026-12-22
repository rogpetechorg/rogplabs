// Webhook do Asaas: autenticado pelo token do painel (cabeçalho asaas-access-token), idempotente pelo id do evento.
import { UUID } from '../../public/measurement-contract.js';
import { readJson } from '../../lib/http/respond.mjs';
import { keyFor, safeEqual } from '../../lib/tokens.mjs';

export default ({ config, store, orders }) => ({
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
      if (order && order.asaasPaymentId === payment.id) await orders.settle(order, payment.status);
    }
    return json(200, { received: true });
  },
});
