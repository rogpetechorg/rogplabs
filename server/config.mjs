// Único ponto que lê variáveis de ambiente. O resto do servidor recebe este objeto.
// Lista completa e significado de cada variável: docs/operacao.md.
import { resolve } from 'node:path';

const PRODUCTION_ORIGIN = 'https://rogplabs.rogpe.tech';

// ADMIN_EMAILS="ana@x.com:admin,bia@y.com:editor" → Map(email → papel). Sem papel explícito: editor.
function parseAdmins(value = '') {
  return new Map(String(value).split(',').map(part => part.trim()).filter(Boolean).map(part => {
    const [email, role = 'editor'] = part.split(':').map(s => s.trim());
    return [email.toLowerCase(), role];
  }));
}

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

    asaas: {
      apiKey: env.ASAAS_API_KEY || '',
      baseUrl: (env.ASAAS_BASE_URL || 'https://api-sandbox.asaas.com/v3').replace(/\/$/, ''),
      webhookToken: env.ASAAS_WEBHOOK_TOKEN || '',
    },
    mail: {
      baseUrl: (env.ACCESS_MAIL_BASE_URL || '').replace(/\/$/, ''),
      credentials: env.ACCESS_MAIL_CREDENTIALS || '',
      templateId: Number(env.ACCESS_MAIL_TEMPLATE_ID),
    },
    crm: { baseUrl: env.CRM_BASE_URL || '', apiKey: env.CRM_API_KEY || '' },
    gateway: { url: env.EVENT_GATEWAY_URL || '', key: env.EVENT_GATEWAY_KEY || '', source: env.EVENT_GATEWAY_SOURCE || '' },
  };
}
