// Eventos de medição enviados pelo navegador (public/analytics.js), só com consentimento.
import { event } from '../models/event.mjs';
import { readJson } from '../../lib/http/respond.mjs';

export default ({ funnel, knownPath }) => ({
  async create({ req, json }) {
    const record = event(await readJson(req), { has: knownPath });
    if (!record) return json(422, { error: 'invalid_input' });
    await funnel.track(record).catch(() => {});
    return json(202, { accepted: true });
  },
});
