// Twenty CRM: entrega de contatos e inscrições da fila. O id do registro é estável para reconciliar retentativas.
// Fora da produção, só fala com o CRM de homologação (CRM_STAGE_BASE_URL); ver server/config.mjs.
import { crmPayload } from '../models/lead.mjs';

export async function deliverIntake(payload, { baseUrl, apiKey }, request = fetch) {
  if (!baseUrl || !apiKey) return 'ignorar';
  const url = `${baseUrl.replace(/\/$/, '')}/rest/intakeRequests`;
  const headers = { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' };
  const existing = await request(`${url}/${payload.id}`, { headers, signal: AbortSignal.timeout(8000) });
  if (existing.ok) {
    const data = await existing.json(); const item = data.data?.intakeRequest ?? data.intakeRequest ?? data;
    return item.externalId === payload.externalId && item.brandKey === payload.brandKey && item.systemKey === payload.systemKey;
  }
  if (existing.status !== 404) return false;
  const response = await request(url, { method: 'POST', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000) });
  return response.ok;
}

export const deliverLead = (record, config, request = fetch) => deliverIntake(crmPayload(record), config, request);

// Job da outbox que entrega um contato do formulário /contato ao CRM.
export const contactJob = ({ store, config, funnel, request }) => async id => {
  const lead = await store.get('leads', id);
  if (!lead || lead.state === 'delivered') return true;
  const result = await deliverLead(lead, config.crm, request);
  if (result === true) {
    await store.save('leads', { ...lead, state: 'delivered' });
    await funnel.emit('crm_delivered', id, { form: 'contact', interest: lead.interest }, '/contato/');
  }
  return result;
};
