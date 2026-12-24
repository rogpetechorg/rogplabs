// Jobs do Twenty: contato do formulário e inscrição da fila.
import { ROUTING } from '../../public/measurement-contract.js';
import { crmPayload } from '../models/waitlist.mjs';
import { deliverIntake, deliverLead } from '../services/crm.mjs';

export default ({ store, config, funnel, request }) => ({
  async contato(id) {
    const lead = await store.get('leads', id);
    if (!lead || lead.state === 'delivered') return true;
    const result = await deliverLead(lead, config.crm, request);
    if (result === true) {
      await store.save('leads', { ...lead, state: 'delivered' });
      await funnel.emit('crm_delivered', id, { form: 'contact', interest: lead.interest }, '/contato/');
    }
    return result;
  },

  async fila(id) {
    const entry = await store.get('waitlist', id);
    if (!entry) return true;
    const payload = crmPayload(entry, { routing: ROUTING, version: config.launch.consentimento.versao, interests: config.waitlist.interests });
    return deliverIntake(payload, config.crm, request);
  },
});
