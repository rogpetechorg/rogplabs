import { withdrawalDeadline, withdrawalText } from '../models/withdrawal.mjs';

// Caixa de avisos internos da equipe.
const EQUIPE = 'alertas@rogpe.tech';
const dia = value => new Date(value).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const diaLongo = day => new Date(`${day}T12:00:00-03:00`).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'long' });
const reais = centavos => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// Linha do e-mail da compra. Recurso gratuito não tem devolução.
const prazo = (order, product) => order.valor > 0 && order.paidAt ? `Último dia para desistir: ${diaLongo(withdrawalDeadline(order, product))}. ${withdrawalText(order.desistencia)}` : undefined;

export default ({ store, products, access, refundMailer, alertMailer, locked }) => ({
  async entrega(id) {
    return locked(`order:${id}`, async () => {
      const order = await store.get('orders', id);
      if (order?.emissor !== 'payments' || order.mailDelivery === 'enviado') return true;
      if (order.mailDelivery === 'enviando' || order.mailDelivery === 'revisao') throw new Error('entrega_incerta_revisao');
      if (['estornado', 'cancelado'].includes(order.estado)) return true;
      if (order.paymentSuspended) return 'aguardar';
      if (!access.canEmail) return 'ignorar';
      const desistencia = prazo(order, await products.get(order.produto));
      await store.save('orders', { ...order, mailDelivery: 'enviando' });
      let sent;
      try { sent = await access.sendLink(order.email, { titulo: order.titulo, desistencia, conservative: true }); } catch {
        await store.save('orders', { ...order, mailDelivery: 'revisao' });
        throw new Error('entrega_incerta_revisao');
      }
      await store.save('orders', { ...order, mailDelivery: sent ? 'enviado' : 'recusado' });
      return sent;
    });
  },

  // Avisa o comprador uma vez, depois do reembolso total. Sem resposta conclusiva, para em revisão em vez de repetir.
  async reembolso(id) {
    return locked(`order:${id}`, async () => {
      const order = await store.get('orders', id);
      if (order?.emissor !== 'payments' || order.estado !== 'estornado' || order.refundMail === 'enviado') return true;
      if (['enviando', 'revisao'].includes(order.refundMail)) throw new Error('aviso_incerto_revisao');
      if (!refundMailer) return 'ignorar';
      await store.save('orders', { ...order, refundMail: 'enviando' });
      let sent;
      try { sent = await refundMailer.send(order.email, { titulo: order.titulo, valor: reais(order.valor), pedido: order.id }, { conservative: true }); } catch {
        await store.save('orders', { ...order, refundMail: 'revisao' });
        throw new Error('aviso_incerto_revisao');
      }
      await store.save('orders', { ...order, refundMail: sent ? 'enviado' : 'recusado' });
      return sent;
    });
  },

  // Avisa a equipe de um pedido de devolução, sem nome, e-mail, documento nem motivo. Repete até sair.
  async devolucao(id) {
    return locked(`order:${id}`, async () => {
      const order = await store.get('orders', id);
      if (order?.devolucaoPedida?.avisadaEm) return true;
      if (!order?.devolucaoPedida || !alertMailer) return 'insistir';
      const limite = withdrawalDeadline(order, await products.get(order.produto));
      const sent = await alertMailer.send(EQUIPE, {
        pedido: order.id, valor: reais(order.valor), pedidoEm: dia(order.devolucaoPedida.em), prazo: dia(`${limite}T12:00:00-03:00`), regra: withdrawalText(order.desistencia),
      }).catch(() => false);
      if (!sent) return 'insistir';
      await store.save('orders', { ...order, devolucaoPedida: { ...order.devolucaoPedida, avisadaEm: new Date().toISOString() } });
      return true;
    });
  },
});
