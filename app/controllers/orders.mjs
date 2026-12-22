// Compra: POST /api/pedidos cria o pedido (Pix, cartão ou gratuito); GET /api/pedidos/:id acompanha.
import { UUID } from '../../public/measurement-contract.js';
import { readJson, HttpError } from '../../lib/http/respond.mjs';
import { hashSecret, newSecret, safeEqual } from '../../lib/tokens.mjs';
import { validateBuyer, publicOrder } from '../models/order.mjs';
import { attribution } from '../models/waitlist.mjs';

export default ({ store, products, orders, grants, access, asaas, locked }) => ({
  async create({ req, json }) {
    const input = await readJson(req);
    const product = await products.get(String(input?.produto || ''));
    if (!products.visible(product)) throw new HttpError(404, 'produto_indisponivel');
    const free = product.preco === 0;
    const { buyer, errors } = validateBuyer(input, { free });
    if (Object.keys(errors).length) return json(422, { error: 'invalid_input', campos: errors });

    if (free) {
      if (!access.canEmail) return json(503, { error: 'email_indisponivel' });
      await grants.grant(buyer.email, product.id, 'gratuito');
      const sent = await access.sendLink(buyer.email, { titulo: product.titulo }).catch(() => false);
      return sent ? json(202, { estado: 'link_enviado' }) : json(502, { error: 'email_falhou' });
    }

    if (!asaas) return json(503, { error: 'pagamento_indisponivel' });
    const id = String(req.headers['x-idempotency-key'] || '');
    if (!UUID.test(id)) return json(400, { error: 'idempotency_key' });
    return locked(`order:${id}`, async () => {
      if (await store.get('orders', id)) return json(409, { error: 'pedido_existente' });
      const secret = newSecret();
      const order = { id, produto: product.id, titulo: product.titulo, valor: product.preco, email: buyer.email, nome: buyer.nome, metodo: buyer.metodo, atribuicao: attribution(input.atribuicao), estado: 'criando', secretHash: hashSecret(secret), createdAt: new Date().toISOString() };
      await store.create('orders', order);
      try {
        const customer = await asaas.customer({ name: buyer.nome, email: buyer.email, cpfCnpj: buyer.cpfCnpj });
        const payment = await asaas.charge({ customer, metodo: buyer.metodo, centavos: product.preco, descricao: `rogpLabs · ${product.titulo}`, pedido: id });
        Object.assign(order, { asaasPaymentId: payment.id, invoiceUrl: payment.invoiceUrl, estado: 'aguardando' });
        if (buyer.metodo === 'pix') { const pix = await asaas.pix(payment.id); order.pix = { copiaECola: pix.payload, imagem: pix.encodedImage, expira: pix.expirationDate }; }
        await store.save('orders', order);
        return json(201, { ...publicOrder(order), segredo: secret });
      } catch (error) {
        await store.save('orders', { ...order, estado: 'falhou', erro: error.detail || error.message });
        return json(502, { error: 'pagamento_falhou' });
      }
    });
  },

  // Só o navegador que comprou (com o segredo do pedido) consulta. Se o webhook atrasar, confirma no Asaas.
  // Pago: entrega um cookie de sessão restrito ao produto comprado.
  async show({ req, params, json }) {
    let order = UUID.test(params.id) ? await store.get('orders', params.id) : null;
    if (!order || !safeEqual(order.secretHash, hashSecret(req.headers['x-pedido-segredo'] || ''))) return json(404, { error: 'not_found' });
    if (order.estado === 'aguardando') order = await orders.reconcile(order);
    const headers = {};
    if (order.estado === 'pago' && access.enabled) {
      const current = access.customer(req);
      if (current?.k !== 'conta' || current.e !== order.email) headers['set-cookie'] = access.issue('pedido', { e: order.email, r: [order.produto] });
    }
    return json(200, publicOrder(order), headers);
  },
});
