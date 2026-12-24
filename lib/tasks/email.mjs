// Instala (ou atualiza) o modelo do link de acesso no Listmonk e grava ACCESS_MAIL_TEMPLATE_ID.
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
    const name = 'rogpLabs · link de acesso';
    const template = { name, type: 'tx', subject: 'Seu link de acesso ao rogpLabs', body: await readFile(new URL('../../app/mailers/access-mailer.html', import.meta.url), 'utf8') };
    const found = (await call('/api/templates')).find(t => t.name === name);
    const saved = found ? await call(`/api/templates/${found.id}`, 'PUT', template) : await call('/api/templates', 'POST', template);
    const id = saved?.id ?? found?.id;
    console.log(`Modelo ${found ? 'atualizado' : 'criado'} no Listmonk: id ${id}`);
    if (flags.app) {
      const changed = await setEnv(flags.app, { ACCESS_MAIL_TEMPLATE_ID: String(id), ACCESS_MAIL_BASE_URL: env.ACCESS_MAIL_BASE_URL || base });
      console.log(`Variáveis gravadas no Dokploy (${flags.app}): ${changed.join(', ')}`);
      await deployIf(flags.app);
    }
  },
});
