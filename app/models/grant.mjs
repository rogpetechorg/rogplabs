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
        const grant = { origem, desde: new Date().toISOString() };
        const current = record.produtos[produto];
        if (!current) record.produtos[produto] = grant;
        else if (current.origem !== origem && !current.adicionais?.some(item => item.origem === origem)) {
          current.adicionais = [...(current.adicionais || []), grant];
        }
        await store.save('grants', record); return record;
      });
    },
    // origem undefined revoga qualquer liberação (ação de suporte).
    async revoke(email, produto, origem) {
      const id = idFor(email);
      return locked(id, async () => {
        const record = await store.get('grants', id);
        const current = record?.produtos[produto];
        if (!current) return false;
        if (origem === undefined) delete record.produtos[produto];
        else {
          const remaining = [current, ...(current.adicionais || [])].filter(item => item.origem !== origem);
          if (remaining.length === 1 + (current.adicionais?.length || 0)) return false;
          if (!remaining.length) delete record.produtos[produto];
          else {
            const [{ origem: first, desde }, ...adicionais] = remaining;
            record.produtos[produto] = { origem: first, desde, ...(adicionais.length && { adicionais }) };
          }
        }
        await store.save('grants', record);
        return true;
      });
    },
    async has(email, produto) { return Boolean((await api.get(email))?.produtos[produto]); },
  };
  return api;
}
