// Pedido: compra de um produto. Estados: criando → aguardando → pago | vencido | estornado; falhou se o Asaas recusar.
import { canWithdraw, withdrawalDeadline, withdrawalText } from './withdrawal.mjs';
import { validCpfCnpj } from '../helpers/documento.mjs';

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAID = new Set(['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH']);
const REVERSED = new Set(['REFUNDED', 'REFUND_REQUESTED', 'CHARGEBACK_REQUESTED', 'CHARGEBACK_DISPUTE', 'DELETED']);

export const stateFromAsaas = status => PAID.has(status) ? 'pago' : REVERSED.has(status) ? 'estornado' : status === 'OVERDUE' ? 'vencido' : 'aguardando';
export const normalizeEmail = value => String(value || '').trim().toLowerCase().slice(0, 180);

// Valida os dados do comprador. Produto gratuito pede só e-mail e aceite.
export function validateBuyer(input, { free }) {
  const email = normalizeEmail(input?.email);
  const errors = {};
  if (!EMAIL.test(email)) errors.email = 'Informe um e-mail válido, como nome@exemplo.com';
  if (free) {
    if (input?.aceite !== true) errors.aceite = 'Autorize o envio do link por e-mail';
    return { buyer: { email }, errors };
  }
  const nome = String(input?.nome || '').trim().slice(0, 120);
  const cpfCnpj = validCpfCnpj(input?.cpfCnpj);
  const metodo = ['pix', 'cartao'].includes(input?.metodo) ? input.metodo : '';
  if (nome.length < 3) errors.nome = 'Informe seu nome completo';
  if (!cpfCnpj) errors.cpfCnpj = 'Confira o número. Precisamos do CPF ou CNPJ para emitir a cobrança';
  if (!metodo) errors.metodo = 'Escolha Pix ou cartão';
  if (input?.aceite !== true) errors.aceite = 'Confirme que leu os termos de compra';
  return { buyer: { email, nome, cpfCnpj, metodo }, errors };
}

// O QR Code pode valer por meses além da cobrança. O comprador vê o vencimento do pedido, nunca a validade do código.
const publicPix = ({ pix, dueDate }) => pix && { copiaECola: pix.copiaECola, imagem: pix.imagem, vence: dueDate };

// As três formas abaixo recebem o produto atual: o prazo para desistir acompanha a turma adiada.

// O que o navegador do comprador pode ver do pedido. A página de cobrança do Asaas é só para cartão.
export const publicOrder = (order, product) => ({
  pedido: order.id, produto: order.produto, estado: order.estado, metodo: order.metodo, valor: order.valor,
  invoiceUrl: order.metodo === 'pix' ? undefined : order.invoiceUrl, pix: order.estado === 'aguardando' ? publicPix(order) : undefined,
  ...(order.emissor === 'payments' && order.estado === 'processando' &&
    !order.chargeAttempted && { repetir: true }),
  // Cancelado sem nenhum valor recebido ou devolvido: só assim a tela pode dizer que nada foi cobrado.
  ...(order.estado === 'cancelado' && order.paymentStatus === 'canceled' && !order.paidAt && !order.refundedCents && !order.paymentReview && { semPagamento: true }),
  ...(order.estado === 'pago' && { desistenciaAte: withdrawalDeadline(order, product) }),
  ...(['prazo_sem_cobranca', 'teste_fechado', 'documento_recusado'].includes(order.paymentIssue) && { semCobranca: true }),
  ...(order.paymentIssue === 'teste_fechado' && { testeFechado: true }),
});

// Compra na área do cliente. O motivo da devolução fica só com a administração.
export const customerOrder = (order, product) => ({
  pedido: order.id, produto: order.produto, titulo: order.titulo, valor: order.valor, metodo: order.metodo, estado: order.estado, pagoEm: order.paidAt,
  desistenciaAte: withdrawalDeadline(order, product), regraDesistencia: withdrawalText(order.desistencia), podeDevolver: canWithdraw(order, product), devolucaoPedidaEm: order.devolucaoPedida?.em,
});

// O que a administração vê (sem segredo nem documento).
export const adminOrder = ({ secretHash, cpfCnpj, pix, invoiceUrl, customerRef, customerAccountRef, paymentEventId, paymentIdentity, paymentAttempt, ...order }, product) => ({ ...order, desistenciaAte: withdrawalDeadline(order, product) });
