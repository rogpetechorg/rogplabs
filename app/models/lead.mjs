// Contato enviado pelo formulário /contato. Valida, normaliza e monta o payload do CRM.
import { ROUTING, VERSION, UUID } from '../../public/measurement-contract.js';
import { EMAIL } from './order.mjs';
import { toE164 } from './waitlist.mjs';
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

// Valida o formulário. Devolve { contact } ou { errors } com a mensagem de cada campo, pelo nome usado no formulário.
export function validateLead(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { errors: { formulario: 'Envie os campos do formulário' } };
  if (text(input.website, 100)) return { errors: { formulario: 'Envio recusado' } };
  const errors = {};
  const name = text(input.name, 120), email = text(input.email, 180).toLowerCase(), context = text(input.context, 4000);
  const legacyConsent = input.emailConsent === undefined && input.whatsappConsent === undefined;
  const emailConsent = legacyConsent ? input.consent === true : input.emailConsent === true;
  const whatsappConsent = input.whatsappConsent === true;
  const whatsapp = toE164(input.whatsapp);
  if (!name) errors.name = 'Informe seu nome';
  if (!EMAIL.test(email)) errors.email = 'Informe um e-mail válido, como nome@exemplo.com';
  if (whatsapp === null) errors.whatsapp = 'Informe o WhatsApp com DDD, como (11) 90000-0000';
  else if (whatsappConsent && !whatsapp) errors.whatsapp = 'Informe o WhatsApp para receber o retorno por lá';
  if (!emailConsent && !whatsappConsent) errors.emailConsent = 'Escolha ao menos um canal de retorno';
  if (!['partnership', 'experiment', 'training', 'other'].includes(input.interest)) errors.interest = 'Escolha o assunto';
  if (context.length < 20) errors.context = 'Conte o contexto em pelo menos 20 caracteres';
  if (Object.keys(errors).length) return { errors };
  return { contact: { name, email, emailConsent, whatsappConsent, whatsapp: whatsappConsent ? whatsapp : '', company: text(input.company, 160), context, interest: input.interest } };
}

// Registro pronto para gravar, ou null se a entrada não é válida.
export function intake(input, id) {
  const { contact } = validateLead(input);
  if (!contact || !UUID.test(id)) return null;
  return { id, ...ROUTING, pipeline: 'sales', type: 'lead', ...contact, consentVersion: VERSION, createdAt: new Date().toISOString(), state: 'queued', reference: `LABS-${id.slice(0, 8).toUpperCase()}` };
}
export function crmPayload(record) {
  // Keep the existing Twenty schema. Put authorized channel details in the existing context field.
  const context = record.whatsappConsent
    ? `Retorno por WhatsApp autorizado: ${record.whatsapp}. Retorno por e-mail: ${record.emailConsent ? 'autorizado' : 'não autorizado'}.\n\n${record.context}`
    : record.context;
  return { id: record.id, name: record.reference, schemaVersion: VERSION, requestType: 'lead', tenantKey: ROUTING.tenant, systemKey: ROUTING.system, brandKey: ROUTING.brand, pipelineKey: 'sales', externalId: record.id, occurredAt: record.createdAt, contactName: record.name, contactEmail: record.emailConsent === false ? '' : record.email, companyName: record.company, interest: record.interest, context, privacyConsent: true, consentVersion: record.consentVersion, source: 'website', locale: 'pt', status: 'received' };
}
