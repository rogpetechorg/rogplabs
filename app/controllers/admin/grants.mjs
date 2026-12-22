// Acessos por e-mail: consulta, liberação manual, revogação e reenvio do link.
import { readJson, HttpError } from '../../../lib/http/respond.mjs';
import { EMAIL, normalizeEmail } from '../../models/order.mjs';

export default ({ products, grants, access, audit }) => {
  function emailFrom(value) { const email = normalizeEmail(value); if (!EMAIL.test(email)) throw new HttpError(422, 'invalid_input', { campos: { email: 'E-mail inválido' } }); return email; }
  return {
    async show({ url, json }) {
      const email = emailFrom(url.searchParams.get('email'));
      return json(200, { email, produtos: (await grants.get(email))?.produtos ?? {} });
    },
    async create({ req, actor, json }) {
      const input = await readJson(req); const email = emailFrom(input?.email);
      if (!await products.get(String(input?.produto))) throw new HttpError(404, 'produto_nao_encontrado');
      await grants.grant(email, input.produto, `admin:${actor.nome}`);
      await audit.log(actor, 'acesso.conceder', `${email}:${input.produto}`);
      if (input.enviarLink === true) await access.sendLink(email).catch(() => false);
      return json(200, { email, produtos: (await grants.get(email)).produtos });
    },
    async destroy({ req, actor, json }) {
      const input = await readJson(req); const email = emailFrom(input?.email);
      const removed = await grants.revoke(email, String(input?.produto));
      if (removed) await audit.log(actor, 'acesso.revogar', `${email}:${input.produto}`);
      return json(200, { revogado: removed });
    },
    async sendLink({ req, actor, json }) {
      const email = emailFrom((await readJson(req))?.email);
      if (!access.canEmail) return json(503, { error: 'email_indisponivel' });
      const sent = await access.sendLink(email).catch(() => false);
      await audit.log(actor, 'acesso.reenviar_link', email);
      return json(sent ? 202 : 502, sent ? { status: 'enviado' } : { error: 'email_falhou' });
    },
  };
};
