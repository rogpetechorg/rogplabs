// Jobs do gateway de eventos da ROGPE.
import { deliverEvent } from '../services/gateway.mjs';

export default ({ store, config, request }) => ({
  async evento(id) {
    const record = await store.get('events', id);
    if (!record || record.state === 'delivered') return true;
    const result = await deliverEvent(record, config.gateway, request);
    if (result === true) await store.save('events', { ...record, state: 'delivered' });
    return result;
  },
});
