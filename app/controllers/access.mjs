// Área do cliente (/acesso): sessão, link por e-mail, conteúdo e arquivos protegidos.
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { readJson, SECURITY_HEADERS } from '../../lib/http/respond.mjs';
import { maskEmail } from '../../lib/tokens.mjs';
import { canWithdraw } from '../models/withdrawal.mjs';
import { customerOrder, EMAIL, normalizeEmail } from '../models/order.mjs';
import { TYPES } from '../models/product.mjs';

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default ({ products, grants, access, audit, store, outbox, locked }) => {
  // Produtos que a sessão pode ver: todos os liberados (conta) ou só o do pedido (pedido).
  async function allowed(session) {
    const record = await grants.get(session.e);
    return Object.entries(record?.produtos || {}).filter(([id]) => session.k === 'conta' || session.r?.includes(id));
  }
  const sees = (session, order) => order?.email === session.e && (session.k === 'conta' || Boolean(session.r?.includes(order.produto)));
  // Compras com pagamento confirmado, inclusive as devolvidas, da mais nova para a mais antiga.
  async function purchases(session) {
    const list = [];
    for await (const order of store.records('orders')) if (order.paidAt && order.valor > 0 && sees(session, order)) list.push(order);
    return list.sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  }
  // Envio depois da resposta. A falha vai para a auditoria com o id da ficha de acesso, sem o e-mail.
  async function deliverLink(email) {
    const record = await grants.get(email);
    if (!record || !Object.keys(record.produtos).length) return;
    let motivo = 'envio_recusado';
    try { if (await access.sendLink(email)) return; } catch (error) { motivo = error.message; }
    await audit.log({ via: 'servico', nome: 'acesso' }, 'acesso.link_falhou', record.id, { motivo });
  }

  return {
    async me({ req, json }) {
      const session = access.customer(req);
      if (!session) return json(401, { error: 'sem_sessao' });
      const produtos = [];
      for (const [id, { desde }] of await allowed(session)) {
        const product = await products.get(id); if (!product) continue;
        const { aulas, prompts, arquivos } = product.conteudo;
        const vazio = !aulas.length && !prompts.length && !arquivos.length;
        produtos.push({
          id, titulo: product.titulo, tipo: product.tipo, tipoLabel: TYPES[product.tipo], entregaveis: product.entregaveis, desde, inicio: product.prevenda?.inicio || null,
          conteudo: vazio ? null : { aulas, prompts, arquivos: arquivos.map(f => ({ titulo: f.titulo, url: `/api/acesso/arquivos/${id}/${encodeURIComponent(f.arquivo)}` })) },
        });
      }
      const compras = await purchases(session);
      return json(200, { email: maskEmail(session.e), nome: compras[0]?.nome?.trim().split(/\s+/)[0] || null, escopo: session.k, produtos, compras: await Promise.all(compras.map(async order => customerOrder(order, await products.get(order.produto)))) });
    },

    async file({ req, res, params, json }) {
      const session = access.customer(req);
      if (!session || !(await allowed(session)).some(([id]) => id === params.produto)) return json(403, { error: 'sem_acesso' });
      const product = await products.get(params.produto);
      const listed = product?.conteudo.arquivos.find(f => f.arquivo === params.nome);
      const info = listed && await products.fileInfo(product.id, listed.arquivo);
      if (!info) return json(404, { error: 'not_found' });
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'application/octet-stream', 'content-length': info.size, 'content-disposition': `attachment; filename="${listed.arquivo}"`, 'cache-control': 'private, no-store' });
      await pipeline(createReadStream(info.target), res);
    },

    // Registra o pedido de devolução e avisa a equipe, que faz a devolução. O acesso continua até ela sair.
    async withdraw({ req, json }) {
      const session = access.customer(req);
      if (!session) return json(401, { error: 'sem_sessao' });
      const input = await readJson(req);
      const id = UUID.test(input?.pedido) ? input.pedido : null;
      const motivo = typeof input?.motivo === 'string' ? input.motivo.trim().slice(0, 600) : '';
      return locked(`order:${id}`, async () => {
        const order = id && await store.get('orders', id);
        if (!order || !sees(session, order)) return json(404, { error: 'not_found' });
        const product = await products.get(order.produto);
        if (order.devolucaoPedida) return json(200, customerOrder(order, product));
        if (!canWithdraw(order, product)) return json(409, { error: 'fora_do_prazo' });
        // O aviso entra na fila antes: se a loja parar entre os dois, a pessoa tenta de novo e nada se perde.
        await outbox.enqueue('payments.devolucao', order.id);
        const updated = { ...order, devolucaoPedida: { em: new Date().toISOString(), ...(motivo && { motivo }) } };
        await store.save('orders', updated);
        return json(201, customerOrder(updated, product));
      });
    },

    // Mesma resposta, no mesmo tempo, com ou sem compra, para não revelar quem é cliente.
    async requestLink({ req, json }) {
      const email = normalizeEmail((await readJson(req))?.email);
      if (!EMAIL.test(email)) return json(422, { error: 'invalid_input', campos: { email: 'Informe um e-mail válido, como nome@exemplo.com' } });
      if (!access.canEmail) return json(503, { error: 'email_indisponivel' });
      json(202, { status: 'se_houver_acesso_enviamos' });
      void deliverLink(email).catch(error => console.error(error));
    },

    async enter({ req, json }) {
      const result = await access.redeem((await readJson(req))?.token, 'conta');
      if (result.error) return json(401, { error: result.error });
      return json(200, { status: 'conectado' }, { 'set-cookie': result.setCookie });
    },

    async leave({ json }) { return json(200, { status: 'desconectado' }, { 'set-cookie': access.clear('conta') }); },
  };
};
