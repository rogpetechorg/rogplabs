// Contato pelo formulário de /contato. Idempotente pela chave enviada pelo navegador.
import { UUID } from '../../public/measurement-contract.js';
import { intake } from '../models/lead.mjs';
import { readJson } from '../../lib/http/respond.mjs';

export default ({ store, outbox, funnel }) => ({
  async create({ req, json }) {
    const key = String(req.headers['x-idempotency-key'] || '');
    if (!UUID.test(key)) return json(400, { error: 'idempotency_key' });
    const record = intake(await readJson(req), key);
    if (!record) return json(422, { error: 'invalid_input' });
    const created = await store.create('leads', record);
    const saved = created ? record : await store.get('leads', record.id);
    if (created) {
      await funnel.emit('lead_received', saved.id, { form: 'contact', interest: saved.interest }, '/contato/').catch(() => {});
      await outbox.enqueue('crm.contato', saved.id).catch(() => {});
    }
    return json(created ? 201 : 200, { reference: saved.reference, status: 'received' });
  },
});
