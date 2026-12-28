// Liga as compras novas ao rogpay: confere a conta com a credencial e grava as variáveis no Dokploy.
// Os valores vêm do ambiente de quem roda o comando (arquivo 0600 da credencial), nunca da linha de comando.
import { paymentsClient } from '../../app/services/payments.mjs';

export const ajuda = [
  'conferir [--app homologacao]              consulta a conta com as variáveis PAYMENTS_* do ambiente, sem alterar nada',
  'conectar [--app homologacao] [--deploy]   confere a conta, grava as variáveis e abre a compra pelo Pay',
  'venda equipe|publico [--app producao] [--deploy]   quem pode comprar: só quem entrou em /admin/ como admin, ou todo mundo',
  'desligar [--app homologacao] [--deploy]   compras novas saem do Pay; pedidos já feitos continuam conciliados',
];

export default ({ env, flags, fail, need, appFor, setEnv, deployIf }) => {
  const appName = flags.app || 'homologacao';
  const conferir = async () => {
    appFor(appName);
    const value = name => need(env[name], `defina ${name} no ambiente (não passe o valor como argumento)`);
    const expected = { productRef: value('PAYMENTS_PRODUCT_REF'), environment: value('PAYMENTS_ENVIRONMENT'), accountRef: value('PAYMENTS_ACCOUNT_REF') };
    if ((expected.environment === 'production') !== (appName === 'producao')) fail(`a credencial é de ${expected.environment} e o app é ${appName}`);
    const settings = { baseUrl: value('PAYMENTS_BASE_URL'), token: value('PAYMENTS_TOKEN'), webhookSecret: value('PAYMENTS_WEBHOOK_SECRET'), ...expected };
    const client = paymentsClient(settings);
    if (!client?.identity) fail('credencial incompleta: confira o endereço https, o segredo de eventos (32 caracteres ou mais) e as referências');
    const { status, data } = await client.account();
    if (status !== 200) fail(`o Pay respondeu HTTP ${status || 'sem conexão'}`);
    if (data.product_ref !== expected.productRef || data.environment !== expected.environment || data.account_ref !== expected.accountRef) fail('a conta do Pay não é a esperada');
    const missing = ['customers:write', 'charges:create', 'charges:read'].filter(scope => !data.scopes?.includes(scope));
    if (missing.length) fail(`faltam permissões na credencial: ${missing.join(', ')}`);
    console.log(`Conta conferida: ${data.product_ref} em ${data.environment}, ${data.available ? 'disponível' : 'indisponível'}, métodos: ${data.allowed_methods.join(', ') || 'nenhum'}`);
    return { settings, data };
  };
  return {
    conferir,
    conectar: async () => {
      const { settings, data } = await conferir();
      if (!data.available) fail('a conta ainda não está disponível no Pay; nada foi alterado');
      const changed = await setEnv(appName, {
        PAYMENTS_BASE_URL: settings.baseUrl, PAYMENTS_TOKEN: settings.token, PAYMENTS_WEBHOOK_SECRET: settings.webhookSecret,
        PAYMENTS_EXPECTED_PRODUCT_REF: settings.productRef, PAYMENTS_EXPECTED_ENVIRONMENT: settings.environment, PAYMENTS_EXPECTED_ACCOUNT_REF: settings.accountRef,
        PAYMENTS_ENABLED: 'true',
      });
      console.log(`Variáveis gravadas no Dokploy (${appName}): ${changed.join(', ')}`);
      await deployIf(appName);
    },
    venda: async ([quem]) => {
      if (!['equipe', 'publico'].includes(quem)) fail('uso: labs pay venda equipe|publico --app homologacao|producao [--deploy]');
      need(flags.app, 'diga em qual app: --app homologacao ou --app producao');
      await setEnv(appName, { VENDA_PARA: quem });
      console.log(quem === 'publico' ? `Venda aberta ao público (${appName}).` : `Venda fechada ao público (${appName}): só a administração compra.`);
      await deployIf(appName);
    },
    desligar: async () => {
      await setEnv(appName, { PAYMENTS_ENABLED: 'false' });
      console.log(`Compras novas pelo Pay desligadas (${appName}).`);
      await deployIf(appName);
    },
  };
};
