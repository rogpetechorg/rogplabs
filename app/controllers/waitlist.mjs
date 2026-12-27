// Fila do lançamento: cadastro (ou devolução da inscrição existente) e consulta com código + segredo.
import { readJson } from '../../lib/http/respond.mjs';

export default ({ waitlist, homeVersions }) => ({
  async create({ req, json }) {
    const input = await readJson(req);
    const result = await waitlist.join(input, { versaoPagina: await homeVersions.converted(req, input) });
    return json(result.created ? 201 : 200, result);
  },
  async show({ req, url, json }) {
    return json(200, await waitlist.me(url.searchParams.get('codigo'), String(req.headers['x-fila-segredo'] || '')));
  },
});
