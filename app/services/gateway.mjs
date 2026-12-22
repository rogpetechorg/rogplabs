// Gateway de eventos da ROGPE: CloudEvents assinados com HMAC.
import { createHmac } from 'node:crypto';

export async function deliverEvent(record, { url, key, source }, request = fetch) {
  if (!url || !key || !source) return 'ignorar';
  const data = { name: record.name, properties: record.properties, path: record.path, sessionId: record.sessionId, tenant: record.tenant, brand: record.brand, system: record.system, schemaVersion: record.schemaVersion };
  const payload = JSON.stringify({ specversion: '1.0', id: record.id, source, type: `com.rogpe.rogplabs.${record.name}`, subject: `rogplabs:${record.path}`, time: record.createdAt, datacontenttype: 'application/json', data });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', key).update(`${timestamp}.`).update(payload).digest('hex');
  const response = await request(url, { method: 'POST', headers: { 'content-type': 'application/cloudevents+json', 'x-rogpe-source': source, 'x-rogpe-timestamp': timestamp, 'x-rogpe-signature': `v1=${signature}` }, body: payload, signal: AbortSignal.timeout(5000) });
  return response.ok;
}
