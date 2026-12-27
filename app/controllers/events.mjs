// Eventos de medição enviados pelo navegador (public/analytics.js), só com consentimento.
import { event } from '../models/event.mjs';
import { readJson } from '../../lib/http/respond.mjs';

export default ({ funnel, homeVersions, knownPath }) => ({
  async create({ req, json }) {
    const record = event(await readJson(req), { has: knownPath });
    if (!record) return json(422, { error: 'invalid_input' });
    // A visita só conta com o evento gravado. Uma falha aqui não atrapalha quem navega: a próxima visita conta.
    const cookies = await funnel.track(record).then(fresh => homeVersions.visit(req, record, fresh)).catch(() => null);
    return json(202, { accepted: true }, cookies ? { 'set-cookie': cookies } : {});
  },
});
