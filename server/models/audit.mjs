// Registro de toda ação administrativa: quem, o quê, sobre qual alvo e quando.
import { randomUUID } from 'node:crypto';

export function createAudit({ store }) {
  return {
    async log(actor, acao, alvo, detalhe) {
      await store.create('audit', { id: randomUUID(), em: new Date().toISOString(), quem: `${actor.via}:${actor.nome}`, papel: actor.papel, acao, alvo, ...(detalhe ? { detalhe } : {}) });
    },
    async recent(limit = 200) { return (await store.all('audit')).sort((a, b) => b.em.localeCompare(a.em)).slice(0, limit); },
  };
}
