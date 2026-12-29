// Pedidos de teste recebidos pela página inicial.
import { UUID } from '../../../public/measurement-contract.js';
import { HttpError } from '../../../lib/http/respond.mjs';

export default ({ store, audit }) => ({
  async index({ json }) {
    const list = (await store.all('suggestions')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 500);
    return json(200, { sugestoes: list });
  },
  async destroy({ params, actor, json }) {
    if (!UUID.test(params.id) || !await store.remove('suggestions', params.id)) throw new HttpError(404, 'nao_encontrado');
    await audit.log(actor, 'sugestoes.apagar', params.id);
    return json(200, { apagado: true });
  },
});
