// Entrada na administração por link de e-mail. Só e-mails de ADMIN_EMAILS recebem o link.
import { readJson } from '../../../lib/http/respond.mjs';
import { EMAIL, normalizeEmail } from '../../models/order.mjs';

export default ({ config, access }) => ({
  async requestLink({ req, json }) {
    const email = normalizeEmail((await readJson(req))?.email);
    if (!EMAIL.test(email)) return json(422, { error: 'invalid_input', campos: { email: 'Informe um e-mail válido' } });
    if (!access.canEmail) return json(503, { error: 'email_indisponivel' });
    if (config.admin.emails.has(email)) await access.sendLink(email, { para: 'admin' }).catch(() => false);
    return json(202, { status: 'se_autorizado_enviamos' });
  },
  async enter({ req, json }) {
    const result = await access.redeem((await readJson(req))?.token, 'admin');
    if (result.error || !config.admin.emails.has(result.email)) return json(401, { error: result.error || 'nao_autorizado' });
    return json(200, { status: 'conectado' }, { 'set-cookie': result.setCookie });
  },
  async me({ actor, json }) { return json(200, { nome: actor.nome, papel: actor.papel, via: actor.via, permissoes: actor.permissoes }); },
  async leave({ json }) { return json(200, { status: 'desconectado' }, { 'set-cookie': access.clear('admin') }); },
});
