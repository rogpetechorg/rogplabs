// Fila do lançamento: cadastro (ou devolução da inscrição existente) e consulta com código + segredo.
import { readJson } from '../../lib/http/respond.mjs';

export default ({ waitlist }) => ({
  async create({ req, json }) {
    const result = await waitlist.join(await readJson(req));
    return json(result.created ? 201 : 200, result);
  },
  async show({ req, url, json }) {
    return json(200, await waitlist.me(url.searchParams.get('codigo'), String(req.headers['x-fila-segredo'] || '')));
  },
});
