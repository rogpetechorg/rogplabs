export default ({ store, access, locked }) => ({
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
});
