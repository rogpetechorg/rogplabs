// Texto alternativo (text/plain) e renderização segura do aviso de reembolso do rogpLabs.
import { readFileSync } from 'node:fs';

export const INSTITUTIONAL_FOOTER = 'R.G.P. Tecnologia Ltda · CNPJ 44.264.280/0001-10 · Rua Sete de Abril, 264, Centro, São Paulo, SP';
export const DEFAULT_SUPPORT_EMAIL = 'contato@rogpe.tech';

const HTML_TEMPLATE = readFileSync(new URL('./refund-mailer.html', import.meta.url), 'utf8');
const ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ESCAPE[ch]);

export function renderRefundText({ titulo, valor, pedido, replyTo = DEFAULT_SUPPORT_EMAIL }) {
  const support = (replyTo || DEFAULT_SUPPORT_EMAIL).trim();
  return [
    'rogpLabs',
    '',
    'Seu reembolso foi confirmado',
    '',
    'O reembolso total da sua compra no rogpLabs foi confirmado. O acesso liberado por essa compra foi encerrado.',
    '',
    `Recurso: ${titulo}`,
    `Valor reembolsado: ${valor}`,
    `Pedido: ${pedido}`,
    '',
    'O valor volta pela mesma forma de pagamento usada na compra. O prazo para aparecer na conta ou na fatura depende do seu banco ou cartão.',
    '',
    `Se você não pediu o reembolso ou tiver alguma dúvida, responda este e-mail ou escreva para ${support} informando o pedido ${pedido}.`,
    '',
    'Você recebeu este e-mail porque este endereço foi usado em uma compra em rogplabs.rogpe.tech.',
    '',
    '--',
    'rogpLabs',
    INSTITUTIONAL_FOOTER,
  ].join('\n');
}

export function renderRefundHtml({ titulo, valor, pedido }) {
  const safe = { titulo: escapeHtml(titulo), valor: escapeHtml(valor), pedido: escapeHtml(pedido) };
  return HTML_TEMPLATE.replace(/\{\{\s*\.Tx\.Data\.(titulo|valor|pedido)\s*\}\}/g, (_, key) => safe[key]);
}
