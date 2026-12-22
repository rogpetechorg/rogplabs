// Chave de API para agentes e scripts: "labs_<id>.<segredo>". Só o hash do segredo é guardado.
import { randomUUID } from 'node:crypto';
import { UUID } from '../../public/measurement-contract.js';
import { hashSecret, newSecret, safeEqual } from '../../lib/tokens.mjs';
import { isRole } from './role.mjs';
import { HttpError } from '../../lib/http/respond.mjs';

const FORMAT = /^labs_([0-9a-f-]{36})\.([A-Za-z0-9_-]{20,})$/;
const view = ({ hash, ...key }) => key;

export function createApiKeys({ store }) {
  return {
    async create({ nome, papel }, criadoPor) {
      nome = String(nome || '').trim().slice(0, 80);
      if (nome.length < 2) throw new HttpError(422, 'chave_invalida', { campos: { nome: 'Dê um nome que identifique quem usa a chave' } });
      if (!isRole(papel)) throw new HttpError(422, 'chave_invalida', { campos: { papel: 'Papel desconhecido' } });
      const id = randomUUID(), secret = newSecret();
      const record = { id, nome, papel, hash: hashSecret(secret), criadoPor, criadoEm: new Date().toISOString(), ultimoUso: null, revogadaEm: null };
      await store.create('apiKeys', record);
      return { ...view(record), chave: `labs_${id}.${secret}` };
    },
    async list() { return (await store.all('apiKeys')).map(view).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)); },
    async revoke(id) {
      if (!UUID.test(id)) throw new HttpError(404, 'nao_encontrado');
      const record = await store.get('apiKeys', id);
      if (!record) throw new HttpError(404, 'nao_encontrado');
      if (!record.revogadaEm) await store.save('apiKeys', { ...record, revogadaEm: new Date().toISOString() });
    },
    async verify(token) {
      const match = FORMAT.exec(token);
      if (!match) return null;
      const record = await store.get('apiKeys', match[1]);
      if (!record || record.revogadaEm || !safeEqual(record.hash, hashSecret(match[2]))) return null;
      // Atualiza o último uso no máximo a cada hora para não escrever a cada requisição.
      if (!record.ultimoUso || Date.now() - Date.parse(record.ultimoUso) > 3600000) await store.save('apiKeys', { ...record, ultimoUso: new Date().toISOString() });
      return record;
    },
  };
}
