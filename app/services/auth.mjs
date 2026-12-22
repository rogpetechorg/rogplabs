// Quem está chamando a administração: chave de API (Authorization: Bearer) ou sessão de admin (cookie).
// ADMIN_TOKEN é a chave raiz (papel admin), usada para criar as demais chaves.
import { safeEqual } from '../../lib/tokens.mjs';
import { actorFor } from '../models/role.mjs';

export function createAuth({ config, apiKeys, access }) {
  return async function authenticate(req) {
    const header = String(req.headers.authorization || '');
    if (header.startsWith('Bearer ')) {
      const token = header.slice(7).trim();
      if (config.admin.token.length >= 32 && safeEqual(token, config.admin.token)) return actorFor({ id: 'root', nome: 'ADMIN_TOKEN', papel: 'admin', via: 'token' });
      const key = await apiKeys.verify(token);
      return key ? actorFor({ id: key.id, nome: key.nome, papel: key.papel, via: 'chave' }) : null;
    }
    const session = access.admin(req);
    const papel = session && config.admin.emails.get(session.e);
    // O papel vem sempre de ADMIN_EMAILS: remover o e-mail da variável encerra o acesso na hora.
    return papel ? actorFor({ id: session.e, nome: session.e, papel, via: 'cookie' }) : null;
  };
}
