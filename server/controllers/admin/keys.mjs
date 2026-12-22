// Chaves de API (para agentes e scripts) e registro de auditoria.
import { readJson } from '../../http/respond.mjs';
import { ROLES, PERMISSIONS } from '../../models/role.mjs';

export default ({ apiKeys, audit }) => ({
  async index({ json }) { return json(200, { chaves: await apiKeys.list(), papeis: ROLES, permissoes: PERMISSIONS }); },
  // A chave completa só aparece nesta resposta. Guarde-a no cofre de segredos do agente.
  async create({ req, actor, json }) {
    const created = await apiKeys.create(await readJson(req), `${actor.via}:${actor.nome}`);
    await audit.log(actor, 'chave.criar', created.id, { nome: created.nome, papel: created.papel });
    return json(201, created);
  },
  async revoke({ params, actor, json }) {
    await apiKeys.revoke(params.id);
    await audit.log(actor, 'chave.revogar', params.id);
    return json(200, { revogada: params.id });
  },
  async audit({ json }) { return json(200, { registros: await audit.recent() }); },
});
