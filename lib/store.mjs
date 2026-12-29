// Persistência em arquivos JSON dentro de DATA_DIR: um diretório por tipo de registro, um arquivo por registro.
// Escrita atômica (arquivo temporário + rename) e criação exclusiva (link) para idempotência.
import { mkdir, readFile, readdir, writeFile, rename, unlink, link } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { UUID } from '../public/measurement-contract.js';

export const SLUG = /^[a-z0-9][a-z0-9-]{1,79}$/;
export const REF_CODE = /^[a-hj-np-z2-9]{8}$/;

// Tipo de registro → formato da chave. Um tipo novo entra aqui e em nenhum outro lugar.
const KINDS = {
  leads: UUID, events: UUID, newsletter: UUID, suggestions: UUID,
  products: SLUG, orders: UUID, grants: UUID, links: UUID, asaasEvents: UUID,
  apiKeys: UUID, audit: UUID,
  waitlist: UUID, waitlistKeys: UUID, referralCodes: REF_CODE, counters: SLUG, consents: UUID, outbox: UUID,
};
// Cópias locais já entregues saem depois destes dias. O que ainda está na fila fica para nova tentativa.
const RETENTION_DAYS = { leads: 30, newsletter: 30, events: 90, outbox: 30 };
const DONE = new Set(['delivered', 'feito', 'ignorado']);

export class Store {
  constructor(root) { this.root = root; }
  async init() { for (const kind of Object.keys(KINDS)) await mkdir(join(this.root, kind), { recursive: true, mode: 0o700 }); }
  path(kind, id) { if (!KINDS[kind]?.test(id)) throw new Error('invalid_key'); return join(this.root, kind, `${id}.json`); }
  async get(kind, id) { try { return JSON.parse(await readFile(this.path(kind, id), 'utf8')); } catch (error) { if (error.code === 'ENOENT') return null; throw error; } }
  async create(kind, record) {
    const path = this.path(kind, record.id), tmp = `${path}.${randomUUID()}.tmp`;
    await writeFile(tmp, JSON.stringify(record), { mode: 0o600 });
    try { await link(tmp, path); return true; } catch (error) { if (error.code === 'EEXIST') return false; throw error; } finally { await unlink(tmp); }
  }
  async save(kind, record) { const path = this.path(kind, record.id), tmp = `${path}.${randomUUID()}.tmp`; await writeFile(tmp, JSON.stringify(record), { mode: 0o600 }); await rename(tmp, path); }
  async remove(kind, id) { try { await unlink(this.path(kind, id)); return true; } catch (error) { if (error.code === 'ENOENT') return false; throw error; } }
  async *records(kind) { for (const file of await readdir(join(this.root, kind))) if (file.endsWith('.json')) { const record = await this.get(kind, file.slice(0, -5)); if (record) yield record; } }
  async all(kind) { const list = []; for await (const record of this.records(kind)) list.push(record); return list; }
  async purge(now = Date.now()) {
    let removed = 0;
    for (const [kind, days] of Object.entries(RETENTION_DAYS)) for await (const record of this.records(kind)) {
      if ((kind === 'newsletter' || DONE.has(record.state)) && now - Date.parse(record.createdAt) > days * 86400000) { await unlink(this.path(kind, record.id)); removed++; }
    }
    return removed;
  }
}
