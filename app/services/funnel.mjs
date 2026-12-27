// Eventos do funil: gravados em DATA_DIR/events e entregues ao gateway pela outbox (app/jobs/gateway.mjs).
import { funnelEvent } from '../models/event.mjs';

export function createFunnel({ store, outbox }) {
  const api = {
    // Evento do navegador já validado (POST /api/events). Devolve false quando o mesmo evento já tinha chegado.
    async track(record, { recover = false } = {}) {
      const created = await store.create('events', record);
      if (created || (recover && (await store.get('events', record.id))?.state === 'queued')) {
        await outbox.enqueue('gateway.evento', record.id);
      }
      return created;
    },
    // Fato do servidor. `fact` identifica o acontecimento; repetir o mesmo fato não gera outro evento.
    async emit(name, fact, properties, path, options) { await api.track(funnelEvent(name, fact, properties, path), options); },
  };
  return api;
}
