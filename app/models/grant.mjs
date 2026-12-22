// Acesso: uma ficha por e-mail com os produtos liberados e a origem de cada liberação
// (id do pedido, "gratuito" ou "admin:<quem>"). Estorno só revoga o que o próprio pedido liberou.
import { keyFor } from '../../lib/tokens.mjs';

export function createGrants({ store, locked }) {
  const idFor = email => keyFor('grant', email);
  const api = {
    async get(email) { return store.get('grants', idFor(email)); },
    async grant(email, produto, origem) {
      const id = idFor(email);
      return locked(id, async () => {
        const record = await store.get('grants', id) || { id, email, produtos: {}, createdAt: new Date().toISOString() };
        if (!record.produtos[produto]) record.produtos[produto] = { origem, desde: new Date().toISOString() };
        await store.save('grants', record); return record;
      });
    },
    // origem undefined revoga qualquer liberação (ação de suporte).
    async revoke(email, produto, origem) {
      const id = idFor(email);
      return locked(id, async () => {
        const record = await store.get('grants', id);
        if (!record?.produtos[produto] || (origem !== undefined && record.produtos[produto].origem !== origem)) return false;
        delete record.produtos[produto]; await store.save('grants', record); return true;
      });
    },
    async has(email, produto) { return Boolean((await api.get(email))?.produtos[produto]); },
  };
  return api;
}
