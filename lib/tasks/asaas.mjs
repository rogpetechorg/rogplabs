// Conecta o Asaas de ponta a ponta: valida a chave, cadastra o webhook e grava as variáveis no Dokploy.
// A chave vem de ASAAS_API_KEY no ambiente de quem roda o comando, nunca da linha de comando.

export const ajuda = [
  'conectar [--app homologacao] [--origem https://...] [--deploy]   usa ASAAS_API_KEY, ASAAS_WEBHOOK_EMAIL e DOKPLOY_TOKEN do ambiente',
];

export default ({ env, flags, fail, need, print, appFor, setEnv, deployIf, secret }) => ({
  conectar: async () => {
    const appName = flags.app || 'homologacao', app = appFor(appName);
    const origin = (flags.origem || app.origin || fail('informe --origem https://... do app de homologação')).replace(/\/$/, '');
    const apiKey = need(env.ASAAS_API_KEY, 'defina ASAAS_API_KEY no ambiente (não passe a chave como argumento)');
    const production = apiKey.includes('_prod_');
    if (production !== (appName === 'producao')) fail(`a chave é de ${production ? 'produção' : 'sandbox'} e o app é ${appName}`);
    const base = production ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3';
    const call = async (path, method = 'GET', body) => {
      const response = await fetch(base + path, { method, headers: { access_token: apiKey, 'content-type': 'application/json', 'user-agent': 'rogplabs-cli' }, body: body && JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { print(data.errors || data); fail(`Asaas recusou ${method} ${path}: HTTP ${response.status}`); }
      return data;
    };
    const email = need(env.ASAAS_WEBHOOK_EMAIL, 'defina ASAAS_WEBHOOK_EMAIL (o Asaas avisa nele quando o webhook falha)');
    await call('/customers?limit=1');
    console.log(`Chave válida (${production ? 'produção' : 'sandbox'}).`);
    const token = secret();
    const webhook = {
      name: 'rogpLabs · pagamentos', url: `${origin}/webhooks/asaas`, enabled: true, interrupted: false, sendType: 'SEQUENTIALLY', authToken: token,
      email,
      events: ['PAYMENT_CREATED', 'PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED', 'PAYMENT_OVERDUE', 'PAYMENT_DELETED', 'PAYMENT_REFUNDED', 'PAYMENT_REFUND_IN_PROGRESS', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE'],
    };
    const existing = (await call('/webhooks')).data?.find(w => w.url === webhook.url);
    if (existing) await call(`/webhooks/${existing.id}`, 'PUT', webhook); else await call('/webhooks', 'POST', webhook);
    console.log(`Webhook ${existing ? 'atualizado' : 'criado'}: ${webhook.url}`);
    const changed = await setEnv(appName, { ASAAS_API_KEY: apiKey, ASAAS_BASE_URL: base, ASAAS_WEBHOOK_TOKEN: token, ACCESS_SECRET: secret(), ADMIN_TOKEN: secret() }, { onlyMissing: ['ACCESS_SECRET', 'ADMIN_TOKEN'] });
    console.log(`Variáveis gravadas no Dokploy (${appName}): ${changed.join(', ')}`);
    await deployIf(appName);
  },
});
