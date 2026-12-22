// Assinatura do briefing: um recibo por tentativa, uma confirmação dupla por endereço.
import { UUID } from '../../public/measurement-contract.js';
import { readJson } from '../../lib/http/respond.mjs';

export default ({ store, newsletter }) => ({
  async create({ req, json }) {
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
