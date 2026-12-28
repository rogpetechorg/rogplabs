const reais = centavos => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default ({ store, access, refundMailer, locked }) => ({
  async entrega(id) {
    return locked(`order:${id}`, async () => {
      const order = await store.get('orders', id);
      if (order?.emissor !== 'payments' || order.mailDelivery === 'enviado') return true;
      if (order.mailDelivery === 'enviando' || order.mailDelivery === 'revisao') throw new Error('entrega_incerta_revisao');
      if (['estornado', 'cancelado'].includes(order.estado)) return true;
      if (order.paymentSuspended) return 'aguardar';
      if (!access.canEmail) return 'ignorar';
      await store.save('orders', { ...order, mailDelivery: 'enviando' });
      let sent;
      try { sent = await access.sendLink(order.email, { titulo: order.titulo, conservative: true }); } catch {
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
});
