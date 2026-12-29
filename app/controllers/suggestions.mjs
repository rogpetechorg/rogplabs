// Pedido de teste da página inicial. Idempotente pela chave enviada pelo navegador.
import { newSuggestion, validateSuggestion } from '../models/suggestion.mjs';
import { readJson } from '../../lib/http/respond.mjs';

export default ({ store }) => ({
  async create({ req, json }) {
    const { suggestion, errors } = validateSuggestion(await readJson(req));
    if (errors) return json(422, { error: 'invalid_input', campos: errors });
    const record = newSuggestion(suggestion, String(req.headers['x-idempotency-key'] || ''));
    if (!record) return json(400, { error: 'idempotency_key' });
    const created = await store.create('suggestions', record);
    const saved = created ? record : await store.get('suggestions', record.id);
    return json(created ? 201 : 200, { referencia: saved.referencia });
  },
});
