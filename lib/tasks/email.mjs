// Instala (ou atualiza) no Listmonk os modelos do link de acesso, do aviso de reembolso e do aviso de devolução para a equipe e grava os ids no Dokploy.
import { readFile } from 'node:fs/promises';

export const ajuda = [
  'instalar [--app homologacao] [--deploy]   usa LISTMONK_URL e LISTMONK_CREDENTIALS do ambiente',
];

export default ({ env, flags, fail, need, print, setEnv, deployIf }) => ({
  instalar: async () => {
    const base = need(env.LISTMONK_URL, 'defina LISTMONK_URL (ex.: https://listmonk.rogpe.tech)').replace(/\/$/, '');
    const auth = `Basic ${Buffer.from(need(env.LISTMONK_CREDENTIALS, 'defina LISTMONK_CREDENTIALS (usuário de API:token, com permissão de templates)')).toString('base64')}`;
    const call = async (path, method = 'GET', body) => {
      const response = await fetch(base + path, { method, headers: { authorization: auth, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { print(data); fail(`Listmonk recusou ${method} ${path}: HTTP ${response.status}`); }
      return data.data;
    };
    const installed = await call('/api/templates');
    const install = async (name, subject, file) => {
      const template = { name, type: 'tx', subject, body: await readFile(new URL(`../../app/mailers/${file}`, import.meta.url), 'utf8') };
      const found = installed.find(t => t.name === name);
      const saved = found ? await call(`/api/templates/${found.id}`, 'PUT', template) : await call('/api/templates', 'POST', template);
      const id = saved?.id ?? found?.id;
      console.log(`Modelo "${name}" ${found ? 'atualizado' : 'criado'} no Listmonk: id ${id}`);
      return String(id);
    };
    // Nome próprio: o modelo antigo, em HTML, continua servindo a versão que está no ar até a publicação.
    const access = await install('rogpLabs · link de acesso em texto', 'Seu link de acesso ao rogpLabs', 'access-mailer.txt');
    const refund = await install('rogpLabs · reembolso', 'Seu reembolso do rogpLabs foi confirmado', 'refund-mailer.html');
    const alert = await install('rogpLabs · aviso de devolução para a equipe', 'Pedido de devolução no rogpLabs', 'withdrawal-mailer.txt');
    if (flags.app) {
      const changed = await setEnv(flags.app, { ACCESS_MAIL_TEMPLATE_ID: access, ACCESS_MAIL_REFUND_TEMPLATE_ID: refund, ACCESS_MAIL_ALERT_TEMPLATE_ID: alert, ACCESS_MAIL_BASE_URL: env.ACCESS_MAIL_BASE_URL || base });
      console.log(`Variáveis gravadas no Dokploy (${flags.app}): ${changed.join(', ')}`);
      await deployIf(flags.app);
    }
  },
});
