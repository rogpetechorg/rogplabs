// Entrega assíncrona de contatos (CRM) e eventos (gateway). O registro persiste como "queued" até ser entregue;
// a cada minuto até 50 pendentes de cada tipo são reenviados.
import { createHash } from 'node:crypto';
import { deliverLead } from '../services/crm.mjs';
import { deliverEvent } from '../services/gateway.mjs';

const uuidFrom = value => {
  const bytes = createHash('sha256').update(value).digest().subarray(0, 16); bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const h = bytes.toString('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

export function createDelivery({ store, config, request }) {
  const working = new Set();
  let retrying = false;

  // Métrica operacional do funil de contato (recebido, entregue ao CRM), sem dados pessoais.
  async function operational(record, name) {
    const metric = { id: uuidFrom(`${record.id}:${name}`), name, tenant: 'rogpe', brand: 'rogpLabs', system: 'rogplabs.rogpe.tech', schemaVersion: '2026-09-26', properties: { form: 'contact', interest: record.interest }, path: '/contato/', sessionId: '', createdAt: name === 'crm_delivered' ? new Date().toISOString() : record.createdAt, state: 'queued' };
    if (await store.create('events', metric)) void deliver('events', metric);
  }

  async function deliver(kind, record) {
    const key = `${kind}:${record.id}`; if (working.has(key) || record.state === 'delivered') return;
    working.add(key);
    try {
      if (kind === 'leads') await operational(record, 'lead_received');
      const ok = kind === 'leads' ? await deliverLead(record, config.crm, request) : await deliverEvent(record, config.gateway, request);
      if (ok) { if (kind === 'leads') await operational(record, 'crm_delivered'); record.state = 'delivered'; await store.save(kind, record); }
    } catch { /* O registro continua na fila. */ } finally { working.delete(key); }
  }

  async function retry() {
    if (retrying) return; retrying = true;
    try { for (const kind of ['leads', 'events']) { let count = 0; for await (const record of store.records(kind)) if (record.state !== 'delivered') { await deliver(kind, record); if (++count >= 50) break; } } } finally { retrying = false; }
  }
  return { deliver, retry };
}
