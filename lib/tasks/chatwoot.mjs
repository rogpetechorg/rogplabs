// Liga uma caixa do Chatwoot à fila: cadastra o webhook de mensagens e grava o segredo no Dokploy.

export const ajuda = [
  'caixas                                          lista as caixas (CHATWOOT_URL e CHATWOOT_TOKEN do ambiente)',
  'conectar <caixa> [--app homologacao] [--deploy]   cria ou reaproveita o webhook só dessa caixa',
];

export default ({ env, flags, fail, need, appFor, setEnv, deployIf }) => {
  const call = async (path, method = 'GET', body) => {
    const base = need(env.CHATWOOT_URL, 'defina CHATWOOT_URL (ex.: https://chat.rogpe.tech)').replace(/\/$/, '');
    const token = need(env.CHATWOOT_TOKEN, 'defina CHATWOOT_TOKEN (administrador da conta)');
    const response = await fetch(`${base}/api/v1/accounts/${env.CHATWOOT_ACCOUNT_ID || 1}${path}`, { method, headers: { api_access_token: token, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    if (!response.ok) fail(`Chatwoot recusou ${method} ${path}: HTTP ${response.status}`);
    return (await response.json()).payload;
  };
  return {
    caixas: async () => console.table((await call('/inboxes')).map(({ id, name, channel_type: canal, phone_number: numero }) => ({ id, name, canal, numero: numero || '' }))),
    conectar: async ([caixa]) => {
      const appName = flags.app || 'homologacao', url = `${appFor(appName).origin}/webhooks/chatwoot`;
      const inbox = (await call('/inboxes')).find(item => String(item.id) === need(caixa, 'informe o id da caixa (veja `labs chatwoot caixas`)')) || fail(`caixa ${caixa} não existe`);
      const found = (await call('/webhooks')).webhooks.find(item => item.url === url);
      if (found && found.inbox?.id !== inbox.id) fail(`já existe um webhook para ${url} em outra caixa; apague no Chatwoot antes`);
      const webhook = found || (await call('/webhooks', 'POST', { inbox_id: inbox.id, webhook: { name: `rogpLabs · fila (${appName})`, url, subscriptions: ['message_created'] } })).webhook;
      need(webhook.secret, 'este Chatwoot não devolve o segredo do webhook (exige versão com assinatura)');
      console.log(`Webhook ${found ? 'reaproveitado' : 'criado'}: caixa "${inbox.name}" → ${url}`);
      const changed = await setEnv(appName, { CHATWOOT_WEBHOOK_SECRET: webhook.secret, CHATWOOT_INBOX_ID: String(inbox.id) });
      console.log(`Variáveis gravadas no Dokploy (${appName}): ${changed.join(', ')}`);
      await deployIf(appName);
    },
  };
};
