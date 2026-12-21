// Evento de medição consentida. Só dimensões categóricas, nunca dados pessoais.
import { ROUTING, VERSION, UUID, EVENTS, safeProperties } from '../../public/measurement-contract.js';
export function event(input, paths) {
  if (!input || !EVENTS.has(input.name) || input.consentVersion !== VERSION || !UUID.test(input.id) || !UUID.test(input.sessionId)) return null;
  return { id: input.id, name: input.name, ...ROUTING, schemaVersion: VERSION, consentVersion: VERSION, path: paths.has(input.path) ? input.path : '/404.html', sessionId: input.sessionId, properties: safeProperties(input.properties), createdAt: new Date().toISOString(), state: 'queued' };
}
