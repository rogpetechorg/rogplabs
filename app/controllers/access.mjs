// Área do cliente (/acesso): sessão, link por e-mail, conteúdo e arquivos protegidos.
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { readJson, SECURITY_HEADERS } from '../../lib/http/respond.mjs';
import { maskEmail } from '../../lib/tokens.mjs';
import { EMAIL, normalizeEmail } from '../models/order.mjs';
import { TYPES } from '../models/product.mjs';

export default ({ products, grants, access }) => {
  // Produtos que a sessão pode ver: todos os liberados (conta) ou só o do pedido (pedido).
  async function allowed(session) {
    const record = await grants.get(session.e);
    return Object.entries(record?.produtos || {}).filter(([id]) => session.k === 'conta' || session.r?.includes(id));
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
      return json(200, { email: maskEmail(session.e), escopo: session.k, produtos });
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

    // Mesma resposta com ou sem compra, para não revelar quem é cliente.
    async requestLink({ req, json }) {
      const email = normalizeEmail((await readJson(req))?.email);
      if (!EMAIL.test(email)) return json(422, { error: 'invalid_input', campos: { email: 'Informe um e-mail válido, como nome@exemplo.com' } });
      if (!access.canEmail) return json(503, { error: 'email_indisponivel' });
      const record = await grants.get(email);
      if (record && Object.keys(record.produtos).length) await access.sendLink(email).catch(() => false);
      return json(202, { status: 'se_houver_acesso_enviamos' });
    },

    async enter({ req, json }) {
      const result = await access.redeem((await readJson(req))?.token, 'conta');
      if (result.error) return json(401, { error: result.error });
      return json(200, { status: 'conectado' }, { 'set-cookie': result.setCookie });
    },

    async leave({ json }) { return json(200, { status: 'desconectado' }, { 'set-cookie': access.clear('conta') }); },
  };
};
