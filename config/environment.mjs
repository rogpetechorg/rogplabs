// Único ponto que lê variáveis de ambiente. O resto do servidor recebe este objeto.
// Lista completa e significado de cada variável: docs/operacao.md.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PRODUCTION_ORIGIN = 'https://rogplabs.rogpe.tech';

// ADMIN_EMAILS="ana@x.com:admin,bia@y.com:editor" → Map(email → papel). Sem papel explícito: editor.
function parseAdmins(value = '') {
  return new Map(String(value).split(',').map(part => part.trim()).filter(Boolean).map(part => {
    const [email, role = 'editor'] = part.split(':').map(s => s.trim());
    return [email.toLowerCase(), role];
  }));
}

// Formas de pagamento que a loja aceita vender pelo Pay, mesmo que a conta libere outras. Nome desconhecido é ignorado.
const parseMethods = value => value.split(',').map(part => part.trim()).filter(part => ['pix', 'cartao'].includes(part));

// Dados do lançamento (abertura, fila, pré-venda): config/lancamento.json, versionado e sem segredos.
export const launch = JSON.parse(readFileSync(new URL('./lancamento.json', import.meta.url), 'utf8'));
const seller = JSON.parse(readFileSync(new URL('./vendedor.json', import.meta.url), 'utf8'));

export function loadConfig(env = process.env) {
  const publicOrigin = (env.PUBLIC_ORIGIN || PRODUCTION_ORIGIN).replace(/\/$/, '');
  const production = publicOrigin === PRODUCTION_ORIGIN;
  return {
    env, publicOrigin, production,
    secureCookies: publicOrigin.startsWith('https://'),
    trustProxy: env.TRUST_PROXY === 'true',
    dataDir: env.DATA_DIR || resolve('data'),

    admin: { token: env.ADMIN_TOKEN || '', emails: parseAdmins(env.ADMIN_EMAILS) },
    access: { secret: env.ACCESS_SECRET || '' },

    // Rascunhos aparecem e podem ser comprados fora da produção (homologação com Asaas sandbox).
    showDrafts: env.RECURSOS_RASCUNHOS === 'true' || (!production && env.RECURSOS_RASCUNHOS !== 'false' && (env.ASAAS_BASE_URL || '').includes('sandbox')),

    // Quem pode comprar: 'publico' ou 'equipe' (só quem entrou em /admin/ com papel admin). Produção nasce fechada ao público.
    salesTo: (production ? env.VENDA_PARA === 'publico' : env.VENDA_PARA !== 'equipe') ? 'publico' : 'equipe',

    asaas: {
      apiKey: env.ASAAS_API_KEY || '',
      baseUrl: (env.ASAAS_BASE_URL || 'https://api-sandbox.asaas.com/v3').replace(/\/$/, ''),
      webhookToken: env.ASAAS_WEBHOOK_TOKEN || '',
    },
    payments: {
      enabled: env.PAYMENTS_ENABLED === 'true',
      methods: parseMethods(env.PAYMENTS_METHODS || (production ? 'pix' : 'pix,cartao')),
      baseUrl: env.PAYMENTS_BASE_URL || '',
      token: env.PAYMENTS_TOKEN || '',
      webhookSecret: env.PAYMENTS_WEBHOOK_SECRET || '',
      productRef: env.PAYMENTS_EXPECTED_PRODUCT_REF || '',
      environment: env.PAYMENTS_EXPECTED_ENVIRONMENT || '',
      accountRef: env.PAYMENTS_EXPECTED_ACCOUNT_REF || '',
    },
    mail: {
      baseUrl: (env.ACCESS_MAIL_BASE_URL || '').replace(/\/$/, ''),
      credentials: env.ACCESS_MAIL_CREDENTIALS || '',
      templateId: Number(env.ACCESS_MAIL_TEMPLATE_ID),
      refundTemplateId: Number(env.ACCESS_MAIL_REFUND_TEMPLATE_ID),
      from: (env.ACCESS_MAIL_FROM || '').trim(),
      replyTo: (env.ACCESS_MAIL_REPLY_TO || '').trim() || seller.email,
    },
    // Homologação nunca herda o CRM de produção: fora da produção só valem as variáveis CRM_STAGE_*.
    crm: production
      ? { baseUrl: env.CRM_BASE_URL || '', apiKey: env.CRM_API_KEY || '' }
      : { baseUrl: env.CRM_STAGE_BASE_URL || '', apiKey: env.CRM_STAGE_API_KEY || '' },
    launch,
    waitlist: {
      bonus: /^[0-9]{1,3}$/.test(env.FILA_BONUS_INDICACAO || '') ? Number(env.FILA_BONUS_INDICACAO) : launch.fila.bonusIndicacao,
      interests: launch.fila.interesses,
      // Número que recebe "Confirmar fila <código>" no WhatsApp, só dígitos com DDI. Vazio esconde o botão.
      whatsappNumber: /^[1-9][0-9]{9,14}$/.test(env.WHATSAPP_NUMERO || '') ? env.WHATSAPP_NUMERO : '',
    },
    // Webhook do Chatwoot com as mensagens recebidas no WhatsApp. Só a caixa informada é processada.
    chatwoot: { secret: env.CHATWOOT_WEBHOOK_SECRET || '', inboxId: Number(env.CHATWOOT_INBOX_ID) || 0 },
    gateway: { url: env.EVENT_GATEWAY_URL || '', key: env.EVENT_GATEWAY_KEY || '', source: env.EVENT_GATEWAY_SOURCE || '' },
  };
}
