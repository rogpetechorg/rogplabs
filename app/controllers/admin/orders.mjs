// Pedidos para o suporte, com filtros por estado, produto e e-mail.
import { normalizeEmail, adminOrder } from '../../models/order.mjs';

export default ({ store, products }) => ({
  async index({ url, json }) {
    const estado = url.searchParams.get('estado'), produto = url.searchParams.get('produto'), email = url.searchParams.get('email');
    const list = (await store.all('orders'))
      .filter(o => (!estado || o.estado === estado) && (!produto || o.produto === produto) && (!email || o.email === normalizeEmail(email)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 500);
    const catalog = new Map((await products.list()).map(product => [product.id, product]));
    return json(200, { pedidos: list.map(order => adminOrder(order, catalog.get(order.produto))) });
  },
});
