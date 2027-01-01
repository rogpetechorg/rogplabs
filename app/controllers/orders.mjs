// Compra: POST /api/pedidos cria o pedido (Pix, cartão ou gratuito); GET /api/pedidos/:id acompanha.
import { UUID } from '../../public/measurement-contract.js';
import { readJson, HttpError } from '../../lib/http/respond.mjs';
import { hashSecret, newSecret, safeEqual } from '../../lib/tokens.mjs';
import { validateBuyer, publicOrder } from '../models/order.mjs';
import { attribution } from '../models/waitlist.mjs';
import { withdrawalFor } from '../models/withdrawal.mjs';

const possession = /^(?:[a-f0-9]{64}|[A-Za-z0-9_-]{43})$/;

export default ({ config, store, products, orders, grants, access, asaas, paymentOrders, paymentMethods, isTeam, locked, homeVersions }) => ({
  async create({ req, json }) {
    const input = await readJson(req);
    const id = String(req.headers['x-idempotency-key'] || '');
    const saved = UUID.test(id) ? await store.get('orders', id) : null;
    const supplied = String(req.headers['x-pedido-segredo'] || '');
    if (saved?.emissor === 'payments' && (!possession.test(supplied) || !safeEqual(saved.secretHash, hashSecret(supplied)))) {
      return json(409, { error: 'pedido_existente' });
    }
    const product = saved?.emissor === 'payments' ? { id: saved.produto, preco: saved.valor } : await products.get(String(input?.produto || ''));
    if (saved?.emissor !== 'payments' && !products.visible(product, product?.teste && await isTeam(req))) throw new HttpError(404, 'produto_indisponivel');
    const free = product.preco === 0;
    const { buyer, errors } = validateBuyer(input, { free });
    if (Object.keys(errors).length) return json(422, { error: 'invalid_input', campos: errors });

    if (free) {
      if (!access.canEmail) return json(503, { error: 'email_indisponivel' });
      await grants.grant(buyer.email, product.id, 'gratuito');
      const sent = await access.sendLink(buyer.email, { titulo: product.titulo }).catch(() => false);
      return sent ? json(202, { estado: 'link_enviado' }) : json(502, { error: 'email_falhou' });
    }

    if (!UUID.test(id)) return json(400, { error: 'idempotency_key' });
    // Pedido já criado continua, mesmo que a venda feche no meio.
    if (!saved) {
      if (product.teste && !config.payments.enabled) return json(503, { error: 'pagamento_indisponivel' }); // o teste vale pelo rogpay
      const methods = await paymentMethods(req);
      if (!methods.length) return json(503, { error: 'pagamento_indisponivel' });
      if (!methods.includes(buyer.metodo)) return json(422, { error: 'invalid_input', campos: { metodo: 'Esta forma de pagamento não está disponível agora' } });
    }
    return locked(`order:${id}`, async () => {
      const current = await store.get('orders', id);
      const emitter = current ? current.emissor || 'asaas' : config.payments.enabled ? 'payments' : 'asaas';
      if (current && (emitter !== 'payments' || !possession.test(supplied) || !safeEqual(current.secretHash, hashSecret(supplied)) ||
        current.produto !== input.produto || current.email !== buyer.email || current.nome !== buyer.nome || current.metodo !== buyer.metodo)) {
        return json(409, { error: 'pedido_existente' });
      }
      if (emitter === 'payments' ? (!current && !paymentOrders.available) : !asaas) return json(503, { error: 'pagamento_indisponivel' });
      const secret = emitter === 'payments' && possession.test(supplied) ? supplied : newSecret();
      const order = current || { id, emissor: emitter, produto: product.id, titulo: product.titulo, valor: product.preco, email: buyer.email, nome: buyer.nome, metodo: buyer.metodo, atribuicao: attribution(input.atribuicao), ...(product.teste ? { teste: true } : { versaoPagina: await homeVersions.converted(req, input) }), estado: 'criando', secretHash: hashSecret(secret), createdAt: new Date().toISOString(), dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10), desistencia: withdrawalFor(product) };
      if (emitter === 'payments') {
        if (!current) {
          Object.assign(order, {
            estado: 'processando', catalogVersion: product.versao, origin: config.publicOrigin,
            customerRef: `labs-${newSecret()}`,
          });
          Object.assign(order, paymentOrders.intent(order));
          await store.create('orders', order);
        }
        const result = await paymentOrders.issue(order, buyer);
        if (result.order.paymentIssue === 'documento_recusado') return json(422, { error: 'documento_recusado', campos: { cpfCnpj: 'Este CPF ou CNPJ foi recusado e nada foi cobrado. Confira o número e tente de novo' } });
        return json(result.status, { ...publicOrder(result.order, await products.get(result.order.produto)), segredo: secret, ...(result.wait && { aguardar: result.wait }) });
      }
      await store.create('orders', order);
      try {
        const customer = await asaas.customer({ name: buyer.nome, email: buyer.email, cpfCnpj: buyer.cpfCnpj });
        const payment = await asaas.charge({ customer, metodo: buyer.metodo, centavos: product.preco, descricao: `rogpLabs · ${product.titulo}`, pedido: id, vencimento: order.dueDate });
        Object.assign(order, { asaasPaymentId: payment.id, invoiceUrl: payment.invoiceUrl, estado: 'aguardando' });
        if (buyer.metodo === 'pix') { const pix = await asaas.pix(payment.id); order.pix = { copiaECola: pix.payload, imagem: pix.encodedImage }; }
        await store.save('orders', order);
        return json(201, { ...publicOrder(order, product), segredo: secret });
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
    if (order.emissor === 'payments') order = await paymentOrders.reconcile(order.id);
    else if (order.estado === 'aguardando') order = await orders.reconcile(order);
    const headers = {};
    if (order.estado === 'pago' && access.enabled) {
      const current = access.customer(req);
      if (current?.k !== 'conta' || current.e !== order.email) headers['set-cookie'] = access.issue('pedido', { e: order.email, r: [order.produto] });
    }
    return json(200, publicOrder(order, await products.get(order.produto)), headers);
  },
});
