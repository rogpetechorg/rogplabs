// Evento de medição. Só dimensões categóricas, nunca dados pessoais.
import { keyFor } from '../../lib/tokens.mjs';
import { ROUTING, VERSION, UUID, EVENTS, SERVER_EVENTS, safeProperties } from '../../public/measurement-contract.js';

// Evento enviado pelo navegador, depois do consentimento de medição.
export function event(input, paths) {
  if (!input || !EVENTS.has(input.name) || SERVER_EVENTS.has(input.name) || input.consentVersion !== VERSION || !UUID.test(input.id) || !UUID.test(input.sessionId)) return null;
  return { id: input.id, name: input.name, ...ROUTING, schemaVersion: VERSION, consentVersion: VERSION, path: paths.has(input.path) ? input.path : '/404.html', sessionId: input.sessionId, properties: safeProperties(input.properties), createdAt: new Date().toISOString(), state: 'queued' };
}

// Evento do funil emitido pelo servidor (fila, confirmação, pagamento). Sem sessão e sem dados pessoais.
export function funnelEvent(name, fact, properties = {}, path = '/') {
  return { id: keyFor(name, fact), name, ...ROUTING, schemaVersion: VERSION, path, sessionId: '', properties: safeProperties(properties), createdAt: new Date().toISOString(), state: 'queued' };
}
