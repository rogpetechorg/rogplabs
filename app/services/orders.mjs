// Ciclo de vida do pedido depois da cobrança: liquidação (webhook ou consulta), liberação e estorno.
import { stateFromAsaas } from '../models/order.mjs';

export function createOrders({ store, grants, access, asaas, locked, funnel }) {
  const api = {
    async settle(order, asaasStatus) {
      const estado = stateFromAsaas(asaasStatus);
      if (estado === order.estado) return order;
      return locked(`order:${order.id}`, async () => {
        const current = await store.get('orders', order.id);
        if (current.estado === estado) return current;
        if (estado === 'pago') await grants.grant(current.email, current.produto, current.id);
        if (estado === 'estornado') await grants.revoke(current.email, current.produto, current.id);
        const now = new Date().toISOString();
        const updated = { ...current, estado, asaasStatus, updatedAt: now, ...(estado === 'pago' && !current.paidAt ? { paidAt: now } : {}) };
        await store.save('orders', updated);
        if (estado === 'pago') {
          void access.sendLink(updated.email, { titulo: updated.titulo }).catch(() => {});
          await funnel?.emit('payment_confirmed', updated.id, { form: 'checkout', offer: updated.produto, campaign: updated.atribuicao?.utm_campaign?.toLowerCase(), version: updated.versaoPagina }, `/recursos/${updated.produto}/`).catch(() => {});
        }
        return updated;
      });
    },
    // Consulta o Asaas no máximo a cada 5 s por pedido.
    async reconcile(order) {
      if (!asaas || Date.now() - Date.parse(order.checkedAt || 0) < 5000) return order;
      let result = order;
      try { result = await api.settle(order, (await asaas.payment(order.asaasPaymentId)).status); } catch { /* Mantém o estado salvo. */ }
      const fresh = await store.get('orders', order.id);
      const checked = { ...fresh, checkedAt: new Date().toISOString() };
      await store.save('orders', checked);
      return result.estado === fresh.estado ? checked : result;
    },
  };
  return api;
}
