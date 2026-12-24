// Inscrição na fila do lançamento: nome, e-mail, WhatsApp opcional, consentimentos separados por canal,
// interesses e atribuição (UTM + código de indicação). Este arquivo é a fonte única do formato.
import { randomBytes } from 'node:crypto';
import { REF_CODE } from '../../lib/store.mjs';
import { EMAIL, normalizeEmail } from './order.mjs';

const ALPHABET = 'abcdefghjklmnpqrstuvwxyz23456789';
export const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const E164 = /^\+[1-9][0-9]{7,14}$/;

export const newRefCode = () => [...randomBytes(8)].map(b => ALPHABET[b & 31]).join('');
export const isRefCode = value => typeof value === 'string' && REF_CODE.test(value);

// Telefone em E.164. Número brasileiro sem DDI (10 ou 11 dígitos) ganha +55.
export function toE164(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  const phone = raw.startsWith('+') ? `+${digits}` : digits.length === 10 || digits.length === 11 ? `+55${digits}` : `+${digits}`;
  return E164.test(phone) ? phone : null;
}

// UTM e ref da primeira visita, guardados pelo navegador até a conversão. Texto curto, sem formatação.
export function attribution(input) {
  const result = {};
  if (!input || typeof input !== 'object') return result;
  for (const key of UTM) if (typeof input[key] === 'string' && input[key].trim()) result[key] = input[key].trim().replace(/[^\p{L}\p{N} ._:/+-]/gu, '').slice(0, 100);
  if (isRefCode(input.ref)) result.ref = input.ref;
  return result;
}

// Valida a entrada do formulário. Devolve { signup } ou { errors } com mensagens para o campo.
export function validateSignup(input, { interests }) {
  const errors = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { errors: { formulario: 'Envie os campos do formulário' } };
  if (typeof input.website === 'string' && input.website.trim()) return { errors: { formulario: 'Envio recusado' } };
  const nome = String(input.nome ?? '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const email = normalizeEmail(input.email);
  const telefone = toE164(input.telefone);
  const consentimentos = { email: input.consentimentoEmail === true, whatsapp: input.consentimentoWhatsapp === true };
  const allowed = new Set(interests.map(item => item.id));
  const interesses = [...new Set(Array.isArray(input.interesses) ? input.interesses : [])].filter(id => allowed.has(id));
  if (nome.length < 2) errors.nome = 'Informe seu nome';
  if (!EMAIL.test(email)) errors.email = 'Informe um e-mail válido, como nome@exemplo.com';
  if (telefone === null) errors.telefone = 'Informe o WhatsApp com DDD, como (21) 99999-9999';
  if (consentimentos.whatsapp && !telefone) errors.telefone = 'Informe o WhatsApp para receber o aviso por lá';
  if (!consentimentos.email && !consentimentos.whatsapp) errors.consentimentos = 'Escolha ao menos um canal para receber o aviso';
  if (Object.keys(errors).length) return { errors };
  return { signup: { nome, email, telefone, consentimentos, interesses, atribuicao: attribution(input.atribuicao) } };
}

// Pontuação da fila: ordem de chegada menos o bônus por indicação confirmada. Menor pontuação vem antes.
export const score = (entry, bonus) => entry.sequencia - bonus * (entry.indicacoesConfirmadas || 0);

// Posição real de cada inscrição ativa, calculada do banco a cada consulta.
export function rank(entries, bonus) {
  const active = entries.filter(entry => !entry.removidoEm);
  active.sort((a, b) => score(a, bonus) - score(b, bonus) || a.sequencia - b.sequencia);
  return new Map(active.map((entry, index) => [entry.id, index + 1]));
}

// O que a pessoa inscrita vê da própria inscrição.
export const publicEntry = (entry, posicao) => ({
  posicao, codigo: entry.codigo, confirmado: Boolean(entry.confirmadoEm),
  indicacoesConfirmadas: entry.indicacoesConfirmadas || 0, whatsapp: Boolean(entry.telefone && entry.consentimentos.whatsapp),
});

// O que a administração vê (sem o segredo da inscrição).
export const adminEntry = ({ segredoHash, ...entry }, posicao) => ({ ...entry, posicao });

// Mensagem recebida no WhatsApp e repassada pelo operador ou agente.
// O WhatsApp entrega celulares brasileiros antigos sem o nono dígito: +55 21 8888-0001 é +55 21 98888-0001.
export const phoneVariants = phone => {
  const old = phone.match(/^\+55(\d{2})([6-9]\d{7})$/);
  return old ? [phone, `+55${old[1]}9${old[2]}`] : [phone];
};

export const isOptOut = message => /^\s*(sair|parar|stop|cancelar)\b/i.test(String(message ?? ''));
export const confirmationCode = message => String(message ?? '').match(/\bconfirmar\b.*?\b([a-hj-np-z2-9]{8})\b/i)?.[1]?.toLowerCase() ?? null;

// Payload do Twenty no formato de intake já usado pelo contato.
export function crmPayload(entry, { routing, version, interests }) {
  const labels = new Map(interests.map(item => [item.id, item.rotulo]));
  const lines = [
    'Fila do lançamento rogpLabs.',
    `Interesses: ${entry.interesses.map(id => labels.get(id) ?? id).join(', ') || 'não informado'}.`,
    `E-mail autorizado: ${entry.consentimentos.email ? 'sim' : 'não'}. WhatsApp autorizado: ${entry.consentimentos.whatsapp ? `sim (${entry.telefone})` : 'não'}.`,
    ...Object.entries(entry.atribuicao).map(([key, value]) => `${key}: ${value}`),
  ];
  return {
    id: entry.id, name: `LABS-F-${entry.codigo.toUpperCase()}`, schemaVersion: version, requestType: 'lead',
    tenantKey: routing.tenant, systemKey: routing.system, brandKey: routing.brand, pipelineKey: 'sales', externalId: entry.id,
    occurredAt: entry.criadoEm, contactName: entry.nome, contactEmail: entry.consentimentos.email ? entry.email : '', companyName: '',
    interest: 'training', context: lines.join('\n'), privacyConsent: true, consentVersion: entry.versaoConsentimento,
    source: 'website', locale: 'pt', status: 'received',
  };
}
