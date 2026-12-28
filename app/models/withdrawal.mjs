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
const br = day => day.split('-').reverse().join('/');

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

// Frase da pré-venda nos termos. null: não há regra própria a anunciar.
export const presaleTerms = (rule = RULE) => startOf(rule) && `Na pré-venda, você pode desistir em até ${rule.prevenda.dias} dias ${startOf(rule)}.`;

// Frase da página do recurso, só na pré-venda e com regra própria.
export function presaleNotice(product, now = Date.now(), rule = RULE) {
  const { dias, contaDe, inicio } = withdrawalFor(product, now, rule);
  if (!startOf(rule) || !product.prevenda?.inicio || dayOf(now) >= product.prevenda.inicio) return null;
  return `Você pode desistir da compra em até ${dias} dias ${START[contaDe]}${inicio ? `, até ${br(plus(inicio, dias))}` : ''}.`;
}
