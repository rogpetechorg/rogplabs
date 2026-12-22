// CRUD de produtos. Formato e regras em app/models/product.mjs; exemplos em docs/produtos.md.
import { readJson, HttpError } from '../../../lib/http/respond.mjs';
import { FILE_NAME, validate } from '../../models/product.mjs';

const MAX_FILE = 200 * 1024 * 1024;
const TRANSITIONS = { publicar: 'publicado', despublicar: 'rascunho', arquivar: 'arquivado' };

export default ({ products, store, audit }) => {
  const hasOrders = async id => { for await (const order of store.records('orders')) if (order.produto === id) return true; return false; };
  const withFiles = async product => ({ ...product, arquivosEnviados: await products.files(product.id) });
  async function find(id) { const product = await products.get(id); if (!product) throw new HttpError(404, 'nao_encontrado'); return product; }
  const version = req => { const value = req.headers['if-match']; return value === undefined ? undefined : Number(String(value).replace(/"/g, '')); };

  return {
    async index({ json }) { return json(200, { produtos: await products.list() }); },
    async show({ params, json }) { return json(200, await withFiles(await find(params.id))); },

    // PUT /api/admin/produtos/:id — cria ou substitui. Cabeçalho If-Match: <versao> evita sobrescrever outra edição.
    async upsert({ req, params, actor, json }) {
      const input = await readJson(req, 1024 * 1024);
      if (input?.id && input.id !== params.id) throw new HttpError(422, 'produto_invalido', { campos: { id: 'O id do corpo difere do id da URL' } });
      const { product, created } = await products.save({ ...input, id: params.id }, { expectedVersion: version(req) });
      await audit.log(actor, created ? 'produto.criar' : 'produto.editar', product.id, { versao: product.versao });
      return json(created ? 201 : 200, product);
    },

    // POST /api/admin/produtos/importar — { produtos: [...] } ou lista. Valida tudo antes de gravar qualquer item.
    // Com "simular": true só valida e responde o que aconteceria.
    async import({ req, actor, json }) {
      const input = await readJson(req, 4 * 1024 * 1024);
      const items = Array.isArray(input) ? input : input?.produtos ?? input?.itens;
      if (!Array.isArray(items) || !items.length) throw new HttpError(422, 'importacao_invalida', { campos: { produtos: 'Envie { "produtos": [ ... ] }' } });
      const problems = {};
      items.forEach((item, i) => {
        const { errors } = validate({ estado: 'rascunho', ...item });
        if (errors) problems[item?.id || `#${i}`] = errors;
        if (item?.estado && item.estado !== 'rascunho') problems[item.id] = { ...problems[item.id], estado: 'Importação grava rascunhos. Publique depois com /publicar' };
      });
      const ids = items.map(item => item?.id);
      if (new Set(ids).size !== ids.length) problems._ = { id: 'Há ids repetidos no arquivo' };
      if (Object.keys(problems).length) throw new HttpError(422, 'importacao_invalida', { produtos: problems });
      const plan = await Promise.all(items.map(async item => ({ id: item.id, acao: (await products.get(item.id)) ? 'atualizar' : 'criar' })));
      if (input?.simular === true) return json(200, { simulado: true, plano: plan });
      const result = [];
      for (const item of items) {
        const { estado, ...rest } = item;
        const { product, created } = await products.save(rest);
        result.push({ id: product.id, acao: created ? 'criado' : 'atualizado', versao: product.versao, estado: product.estado });
      }
      await audit.log(actor, 'produto.importar', ids.join(','), { total: items.length });
      return json(200, { importados: result });
    },

    async transition({ params, actor, json }) {
      const estado = TRANSITIONS[params.acao];
      if (!estado) throw new HttpError(404, 'not_found');
      const product = await products.setState(params.id, estado);
      await audit.log(actor, `produto.${params.acao}`, product.id);
      return json(200, product);
    },

    async destroy({ params, actor, json }) {
      await products.remove(params.id, { hasOrders });
      await audit.log(actor, 'produto.apagar', params.id);
      return json(200, { apagado: params.id });
    },

    // PUT /api/admin/produtos/:id/arquivos/:nome — corpo binário (application/octet-stream), até 200 MB.
    async uploadFile({ req, params, actor, json }) {
      if (!FILE_NAME.test(params.nome)) throw new HttpError(422, 'nome_invalido');
      const result = await products.writeFile(params.id, params.nome, req, MAX_FILE);
      await audit.log(actor, 'arquivo.enviar', `${params.id}/${params.nome}`, { bytes: result.bytes });
      return json(201, result);
    },
    async deleteFile({ params, actor, json }) {
      await find(params.id);
      await products.deleteFile(params.id, params.nome);
      await audit.log(actor, 'arquivo.apagar', `${params.id}/${params.nome}`);
      return json(200, { apagado: params.nome });
    },
  };
};
