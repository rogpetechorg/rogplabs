// Prazo para desistir da compra: textos da loja e última data de cada pedido, a partir de config/desistencia.json.
// Regra geral: `dias` depois do pagamento. Recurso com turma: `turma.dias`, como decidido por Rodolfo em 01/01/2027.
import RULE from '../../config/desistencia.json' with { type: 'json' };

export { RULE };

const brasilia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });
export const dayOf = instant => brasilia.format(new Date(instant));
const plus = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

// Regra que vale para uma compra feita agora. Fica gravada no pedido: mudar o arquivo não muda compras antigas.
// `inicio` marca a compra de turma. `contaDe` não entra na conta daqui: existe para uma versão anterior da loja, se ela voltar ao ar.
export function withdrawalFor(product, now = Date.now(), rule = RULE) {
  const inicio = product.prevenda?.inicio;
  if (!inicio) return { dias: rule.dias, contaDe: 'pagamento' };
  return { dias: rule.turma.dias, contaDe: dayOf(now) < inicio ? 'inicio' : 'pagamento', inicio };
}

// Último dia (AAAA-MM-DD, em Brasília) para desistir, incluído. O dia de onde a conta parte não entra nela.
// Com turma, a conta parte do início ou do pagamento, o que vier depois. Quem decide é o dia do pagamento, não o do pedido.
// O início é o mais tarde entre o gravado no pedido e o atual do produto: adiar a turma aumenta o prazo, antecipar ou apagar a data não diminui.
// Sem pagamento, não há prazo.
export function withdrawalDeadline(order, product, rule = RULE) {
  if (!order.paidAt) return undefined;
  const paid = dayOf(order.paidAt), { dias, inicio } = order.desistencia ?? { dias: rule.dias };
  // Datas AAAA-MM-DD: a ordem do texto é a ordem do calendário.
  return plus(inicio ? [paid, inicio, product?.prevenda?.inicio || inicio].sort()[2] : paid, dias);
}

// A regra em palavras, a mesma frase nas páginas, nos termos, na área do cliente e nos e-mails.
// Recebe a regra gravada no pedido ou a de withdrawalFor.
export const withdrawalText = ({ dias, inicio } = { dias: RULE.dias, inicio: '' }) => inicio
  ? `Dá para desistir em até ${dias} dias depois do início da turma. Quem paga no dia do início ou depois tem ${dias} dias depois do pagamento. Devolvemos o valor inteiro.`
  : `Dá para desistir em até ${dias} dias depois do pagamento. Devolvemos o valor inteiro.`;

// O pedido de devolução vale para compra paga, uma vez, até o último dia do prazo, no horário de Brasília.
export const canWithdraw = (order, product, now = Date.now(), rule = RULE) =>
  order.estado === 'pago' && order.valor > 0 && !order.devolucaoPedida && dayOf(now) <= withdrawalDeadline(order, product, rule);

// Datas de uma compra feita agora: início da turma, só enquanto ela não começou, e último dia para desistir.
// O dia sai da mesma conta usada no pedido pago, e `regra` é a frase que vale para a compra.
export function saleDates(product, now = Date.now(), rule = RULE) {
  const inicio = product.prevenda?.inicio, desistencia = withdrawalFor(product, now, rule);
  return { inicio: inicio && dayOf(now) < inicio ? inicio : null, desistencia: withdrawalDeadline({ paidAt: now, desistencia }, product, rule), regra: withdrawalText(desistencia) };
}
