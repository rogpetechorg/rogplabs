// Prazo para desistir da compra: textos da loja e última data de cada pedido, a partir de config/desistencia.json.
// prevenda.contaDe: 'pagamento' ou 'inicio' (início da turma). Enquanto for null, a pré-venda segue a regra geral
// e a loja não anuncia outro prazo.
import RULE from '../../config/desistencia.json' with { type: 'json' };

export { RULE };

const START = { pagamento: 'depois do pagamento', inicio: 'depois do início da turma' };
const startOf = rule => Object.hasOwn(START, rule.prevenda.contaDe ?? '') ? START[rule.prevenda.contaDe] : null;
const brasilia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });
const dayOf = instant => brasilia.format(new Date(instant));
const plus = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

// Regra que vale para uma compra feita agora. Fica gravada no pedido: mudar o arquivo não muda compras antigas.
export function withdrawalFor(product, now = Date.now(), rule = RULE) {
  const inicio = product.prevenda?.inicio;
  if (!startOf(rule) || !inicio || dayOf(now) >= inicio) return { dias: rule.dias, contaDe: 'pagamento' };
  return { dias: rule.prevenda.dias, contaDe: rule.prevenda.contaDe, ...(rule.prevenda.contaDe === 'inicio' && { inicio }) };
}

// Último dia (AAAA-MM-DD, em Brasília) para desistir, incluído. O dia do pagamento ou do início não conta.
// Nunca fica abaixo da regra geral, contada do pagamento. Sem pagamento, não há prazo.
export function withdrawalDeadline(order, rule = RULE) {
  if (!order.paidAt) return undefined;
  const paid = dayOf(order.paidAt), { dias, contaDe, inicio } = order.desistencia ?? { dias: rule.dias, contaDe: 'pagamento' };
  // Datas AAAA-MM-DD: a ordem do texto é a ordem do calendário.
  return [plus(contaDe === 'inicio' ? inicio : paid, dias), plus(paid, rule.dias)].sort().at(-1);
}

// O pedido de devolução vale para compra paga, uma vez, até o último dia do prazo, no horário de Brasília.
export const canWithdraw = (order, now = Date.now(), rule = RULE) =>
  order.estado === 'pago' && order.valor > 0 && !order.devolucaoPedida && dayOf(now) <= withdrawalDeadline(order, rule);

// Frase da pré-venda nos termos. null: não há regra própria a anunciar.
export const presaleTerms = (rule = RULE) => startOf(rule) && `Na pré-venda, você pode desistir em até ${rule.prevenda.dias} dias ${startOf(rule)}.`;

// Datas de uma compra feita agora: início da turma, só enquanto ela não começou, e último dia para desistir.
// O dia sai da mesma conta usada no pedido pago.
export function saleDates(product, now = Date.now(), rule = RULE) {
  const inicio = product.prevenda?.inicio;
  return {
    inicio: inicio && dayOf(now) < inicio ? inicio : null,
    desistencia: withdrawalDeadline({ paidAt: now, desistencia: withdrawalFor(product, now, rule) }, rule),
  };
}
