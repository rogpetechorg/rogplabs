// Contato enviado pelo formulário /contato. Valida, normaliza e monta o payload do CRM.
import { ROUTING, VERSION, UUID } from '../../public/measurement-contract.js';
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
export function intake(input, id) {
  if (!input || typeof input !== 'object' || !UUID.test(id)) return null;
  const name = text(input.name, 120), email = text(input.email, 180).toLowerCase(), context = text(input.context, 4000);
  const legacyConsent = input.emailConsent === undefined && input.whatsappConsent === undefined;
  const emailConsent = legacyConsent ? input.consent === true : input.emailConsent === true;
  const whatsappConsent = input.whatsappConsent === true;
  const whatsapp = typeof input.whatsapp === 'string' ? input.whatsapp.trim() : '';
  if ((!emailConsent && !whatsappConsent) || (whatsappConsent && !whatsapp) || (whatsapp && !/^\+[1-9][0-9]{7,14}$/.test(whatsapp))) return null;
  if (text(input.website, 100) || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || context.length < 20 || !['partnership', 'experiment', 'training', 'other'].includes(input.interest)) return null;
  return { id, ...ROUTING, pipeline: 'sales', type: 'lead', name, email, emailConsent, whatsappConsent, whatsapp: whatsappConsent ? whatsapp : '', company: text(input.company, 160), context, interest: input.interest, consentVersion: VERSION, createdAt: new Date().toISOString(), state: 'queued', reference: `LABS-${id.slice(0, 8).toUpperCase()}` };
}
export function crmPayload(record) {
  // Keep the existing Twenty schema. Put authorized channel details in the existing context field.
  const context = record.whatsappConsent
    ? `Retorno por WhatsApp autorizado: ${record.whatsapp}. Retorno por e-mail: ${record.emailConsent ? 'autorizado' : 'não autorizado'}.\n\n${record.context}`
    : record.context;
  return { id: record.id, name: record.reference, schemaVersion: VERSION, requestType: 'lead', tenantKey: ROUTING.tenant, systemKey: ROUTING.system, brandKey: ROUTING.brand, pipelineKey: 'sales', externalId: record.id, occurredAt: record.createdAt, contactName: record.name, contactEmail: record.emailConsent === false ? '' : record.email, companyName: record.company, interest: record.interest, context, privacyConsent: true, consentVersion: record.consentVersion, source: 'website', locale: 'pt', status: 'received' };
}
