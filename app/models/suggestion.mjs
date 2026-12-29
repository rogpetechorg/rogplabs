// Pedido de teste enviado pela página inicial: a pergunta, os links de referência e, se a pessoa quiser resposta, o e-mail.
import { UUID } from '../../public/measurement-contract.js';
import { FORMATS, MAX_LINKS, safeLink } from '../helpers/suggestion.mjs';
import { EMAIL } from './order.mjs';

const text = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

// Valida o formulário. Devolve { suggestion } ou { errors } com a mensagem de cada campo.
export function validateSuggestion(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { errors: { formulario: 'Envie os campos do formulário' } };
  if (text(input.website, 100)) return { errors: { formulario: 'Envio recusado' } };
  const errors = {};
  const pergunta = text(input.pergunta, 2000), email = text(input.email, 180).toLowerCase();
  const given = Array.isArray(input.links) ? input.links.filter(link => typeof link !== 'string' || link.trim()) : [];
  const links = given.slice(0, MAX_LINKS + 1).map(safeLink);
  if (pergunta.length < 10) errors.pergunta = 'Escreva o pedido com pelo menos 10 letras';
  if (links.length > MAX_LINKS) errors.links = `Envie até ${MAX_LINKS} links`;
  else if (links.includes(null)) errors.links = 'Confira os links: um deles não é um endereço válido';
  if (email && !EMAIL.test(email)) errors.email = 'Informe um e-mail válido, como nome@exemplo.com';
  if (Object.keys(errors).length) return { errors };
  return { suggestion: { pergunta, links: [...new Set(links)], formato: Object.hasOwn(FORMATS, input.formato) ? input.formato : 'qualquer', email } };
}

// Registro pronto para gravar, ou null se a chave não é válida.
export const newSuggestion = (suggestion, id) => UUID.test(id)
  ? { id, ...suggestion, referencia: `TESTE-${id.slice(0, 8).toUpperCase()}`, createdAt: new Date().toISOString() } : null;
