// Twenty CRM: entrega de contatos do formulário. O id do registro é estável para reconciliar retentativas.
import { crmPayload } from '../models/lead.mjs';

export async function deliverLead(record, { baseUrl, apiKey }, request = fetch) {
  if (!baseUrl || !apiKey) return false;
  const url = `${baseUrl.replace(/\/$/, '')}/rest/intakeRequests`;
  const headers = { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' };
  const existing = await request(`${url}/${record.id}`, { headers, signal: AbortSignal.timeout(8000) });
  if (existing.ok) {
    const data = await existing.json(); const item = data.data?.intakeRequest ?? data.intakeRequest ?? data;
    return item.externalId === record.id && item.brandKey === 'rogpLabs' && item.systemKey === 'rogplabs.rogpe.tech';
  }
  if (existing.status !== 404) return false;
  const response = await request(url, { method: 'POST', headers, body: JSON.stringify(crmPayload(record)), signal: AbortSignal.timeout(8000) });
  return response.ok;
}
