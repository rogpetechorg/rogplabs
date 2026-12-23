// Eventos do funil: gravados em DATA_DIR/events e entregues ao gateway pela outbox (app/jobs/gateway.mjs).
import { funnelEvent } from '../models/event.mjs';

export function createFunnel({ store, outbox }) {
  const api = {
    // Evento do navegador já validado (POST /api/events).
    async track(record, { recover = false } = {}) {
      if (await store.create('events', record) || (recover && (await store.get('events', record.id))?.state === 'queued')) {
        await outbox.enqueue('gateway.evento', record.id);
      }
    },
    // Fato do servidor. `fact` identifica o acontecimento; repetir o mesmo fato não gera outro evento.
    async emit(name, fact, properties, path, options) { await api.track(funnelEvent(name, fact, properties, path), options); },
  };
  return api;
}
