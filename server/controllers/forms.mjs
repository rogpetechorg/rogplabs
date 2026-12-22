// Formulários públicos: contato (/api/leads), eventos de medição (/api/events), newsletter e fila do lançamento.
import { UUID } from '../../public/measurement-contract.js';
import { intake } from '../models/lead.mjs';
import { event } from '../models/event.mjs';
import { readJson } from '../http/respond.mjs';

export default ({ store, outbox, funnel, newsletter, waitlist, knownPath }) => ({
  async lead({ req, json }) {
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

  async event({ req, json }) {
    const record = event(await readJson(req), { has: knownPath });
    if (!record) return json(422, { error: 'invalid_input' });
    await funnel.track(record).catch(() => {});
    return json(202, { accepted: true });
  },

  // Fila: POST cadastra (ou devolve a inscrição existente); GET /api/fila/eu consulta com código + segredo.
  async join({ req, json }) {
    const result = await waitlist.join(await readJson(req));
    return json(result.created ? 201 : 200, result);
  },
  async queueStatus({ req, url, json }) {
    return json(200, await waitlist.me(url.searchParams.get('codigo'), String(req.headers['x-fila-segredo'] || '')));
  },

  async subscribe({ req, json }) {
    const input = await readJson(req);
    if (!input || typeof input.email !== 'string' || input.email.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) return json(422, { error: 'invalid_email' });
    if (input.emailConsent !== true) return json(422, { error: 'email_consent_required' });
    const id = String(req.headers['x-idempotency-key'] || '');
    if (!UUID.test(id)) return json(400, { error: 'idempotency_key' });
    const reply = receipt => receipt.scope === newsletter.scope && receipt.state === 'accepted'
      ? json(202, { status: 'confirmation_required', reference: receipt.reference })
      : json(409, { error: 'confirmation_unknown', reference: receipt.reference });
    const existing = await store.get('newsletter', id);
    if (existing) return reply(existing);
    if (!await newsletter.ready()) return json(503, { error: 'newsletter_unavailable' });
    const receipt = { id, scope: newsletter.scope, reference: `LABS-N-${id.slice(0, 8).toUpperCase()}`, state: 'pending', createdAt: new Date().toISOString() };
    if (!await store.create('newsletter', receipt)) return reply(await store.get('newsletter', id));
    try {
      if (await newsletter.subscribe(input.email.trim().toLowerCase())) { receipt.state = 'accepted'; await store.save('newsletter', receipt); }
    } catch { /* O efeito pode ter acontecido no provedor. Mantém o recibo pendente para reconciliar. */ }
    return reply(receipt);
  },
});
