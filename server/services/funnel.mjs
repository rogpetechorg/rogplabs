// Eventos do funil: gravados em DATA_DIR/events e entregues ao gateway pela outbox.
import { funnelEvent } from '../models/event.mjs';
import { deliverEvent } from './gateway.mjs';

export function createFunnel({ store, outbox, config, request }) {
  outbox.register('gateway.evento', async id => {
    const record = await store.get('events', id);
    if (!record || record.state === 'delivered') return true;
    const result = await deliverEvent(record, config.gateway, request);
    if (result === true) await store.save('events', { ...record, state: 'delivered' });
    return result;
  });
  const api = {
    // Evento do navegador já validado (POST /api/events).
    async track(record) { if (await store.create('events', record)) await outbox.enqueue('gateway.evento', record.id); },
    // Fato do servidor. `fact` identifica o acontecimento; repetir o mesmo fato não gera outro evento.
    async emit(name, fact, properties, path) { await api.track(funnelEvent(name, fact, properties, path)); },
  };
  return api;
}
