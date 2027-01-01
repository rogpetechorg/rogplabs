// Prazo de desistência: última data e frase, para compra antes, no dia e depois do início da turma.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RULE, canWithdraw, saleDates, withdrawalDeadline, withdrawalFor, withdrawalText } from '../../app/models/withdrawal.mjs';

const curso = { prevenda: { inicio: '2027-01-11' } };
const prazo = (product, criado, pago = criado) => withdrawalDeadline({ paidAt: pago, desistencia: withdrawalFor(product, Date.parse(criado)) });
const TURMA = 'Dá para desistir em até 30 dias depois do início da turma. Quem paga no dia do início ou depois tem 30 dias depois do pagamento. Devolvemos o valor inteiro.';

test('a configuração é a decidida: 7 dias no geral e 30 com turma', () => assert.deepEqual(RULE, { dias: 7, turma: { dias: 30 } }));

test('antes do início: 30 dias depois do início, seja qual for o dia do pagamento', () => {
  for (const pago of ['2026-12-29T15:00:00Z', '2027-01-10T15:00:00Z', '2027-01-11T02:59:59Z']) assert.equal(prazo(curso, pago), '2027-02-10', pago);
});

test('no dia do início e depois: 30 dias depois do pagamento, no dia de Brasília', () => {
  for (const [pago, fim] of [['2027-01-11T03:00:00Z', '2027-02-10'], ['2027-01-12T02:59:00Z', '2027-02-10'], ['2027-01-12T03:00:00Z', '2027-02-11'], ['2027-01-20T15:00:00Z', '2027-02-19'], ['2027-03-01T12:00:00Z', '2027-03-31']]) assert.equal(prazo(curso, pago), fim, pago);
});

test('vale o dia do pagamento, não o do pedido', () => {
  assert.equal(prazo(curso, '2027-01-10T15:00:00Z', '2027-01-12T15:00:00Z'), '2027-02-11');
  // Pedido de pré-venda já gravado antes desta regra, pago depois do início.
  assert.equal(withdrawalDeadline({ paidAt: '2027-03-01T12:00:00Z', desistencia: { dias: 30, contaDe: 'inicio', inicio: '2027-01-11' } }), '2027-03-31');
});

test('sem turma: 7 dias depois do pagamento. Sem pagamento não há prazo, e o pedido antigo guarda a regra dele', () => {
  assert.equal(prazo({}, '2027-01-20T15:00:00Z'), '2027-01-27'); assert.equal(prazo({ prevenda: null }, '2027-01-20T15:00:00Z'), '2027-01-27');
  assert.equal(withdrawalDeadline({ paidAt: '2026-12-27T12:00:00Z' }), '2027-01-03');
  assert.equal(withdrawalDeadline({ paidAt: '2027-01-20T12:00:00Z', desistencia: { dias: 7, contaDe: 'pagamento' } }), '2027-01-27');
  assert.equal(withdrawalDeadline({ desistencia: withdrawalFor(curso) }), undefined);
});

test('dá para pedir até o fim do último dia, e não no dia seguinte', () => {
  for (const [pago, fim] of [['2027-01-05T15:00:00Z', '2027-02-10'], ['2027-01-11T15:00:00Z', '2027-02-10'], ['2027-01-20T15:00:00Z', '2027-02-19']]) {
    const pedido = { estado: 'pago', valor: 9990, paidAt: pago, desistencia: withdrawalFor(curso, Date.parse(pago)) }, vira = Date.parse(`${fim}T03:00:00Z`) + 86400000;
    assert.equal(canWithdraw(pedido, curso, vira - 1000), true, pago); assert.equal(canWithdraw(pedido, curso, vira), false, pago);
  }
});

test('a frase é a mesma antes, no dia e depois do início', () => {
  for (const agora of ['2026-12-29T15:00:00Z', '2027-01-11T15:00:00Z', '2027-03-01T15:00:00Z']) assert.equal(saleDates(curso, Date.parse(agora)).regra, TURMA);
  assert.equal(withdrawalText({ dias: 30, contaDe: 'inicio', inicio: '2027-01-11' }), TURMA);
  for (const regra of [undefined, withdrawalFor({})]) assert.equal(withdrawalText(regra), 'Dá para desistir em até 7 dias depois do pagamento. Devolvemos o valor inteiro.');
});

test('o dia mostrado antes da compra é o mesmo que o pedido pago recebe, e a data de início some quando a turma começa', () => {
  for (const agora of ['2026-12-29T15:00:00Z', '2027-01-11T02:59:00Z', '2027-01-11T03:00:00Z', '2027-03-01T12:00:00Z']) assert.equal(saleDates(curso, Date.parse(agora)).desistencia, prazo(curso, agora), agora);
  assert.equal(saleDates(curso, Date.parse('2027-01-11T02:59:00Z')).inicio, '2027-01-11'); assert.equal(saleDates(curso, Date.parse('2027-01-11T03:00:00Z')).inicio, null);
});

// A versão anterior da loja lê `contaDe`. Se ela voltar ao ar, os pedidos novos continuam com prazo.
test('o pedido guarda a regra num formato que a versão anterior entende', () => {
  assert.deepEqual(withdrawalFor(curso, Date.parse('2027-01-10T15:00:00Z')), { dias: 30, contaDe: 'inicio', inicio: '2027-01-11' });
  assert.deepEqual(withdrawalFor(curso, Date.parse('2027-01-11T15:00:00Z')), { dias: 30, contaDe: 'pagamento', inicio: '2027-01-11' });
  assert.deepEqual(withdrawalFor({}), { dias: 7, contaDe: 'pagamento' });
});

test('turma adiada aumenta o prazo; antecipada, sem data ou produto apagado não diminuem', () => {
  const em = inicio => ({ prevenda: inicio && { inicio } });
  const compra = pago => ({ estado: 'pago', valor: 9990, paidAt: pago, desistencia: withdrawalFor(curso, Date.parse(pago)) });
  const antes = compra('2027-01-05T15:00:00Z'), depois = compra('2027-01-20T15:00:00Z');
  for (const [produto, doAntes, doDepois] of [[em('2027-03-10'), '2027-04-09', '2027-04-09'], [em('2027-01-15'), '2027-02-14', '2027-02-19'], [curso, '2027-02-10', '2027-02-19'], [em('2027-01-02'), '2027-02-10', '2027-02-19'], [em(''), '2027-02-10', '2027-02-19'], [em(null), '2027-02-10', '2027-02-19'], [null, '2027-02-10', '2027-02-19'], [undefined, '2027-02-10', '2027-02-19']]) {
    assert.deepEqual([withdrawalDeadline(antes, produto), withdrawalDeadline(depois, produto)], [doAntes, doDepois], JSON.stringify(produto));
  }
  assert.equal(canWithdraw(antes, em('2027-03-10'), Date.parse('2027-04-09T15:00:00Z')), true); assert.equal(canWithdraw(antes, curso, Date.parse('2027-04-09T15:00:00Z')), false);
  // Compra sem turma guarda 7 dias, mesmo que o produto ganhe uma data depois.
  assert.equal(withdrawalDeadline({ paidAt: '2027-01-05T15:00:00Z', desistencia: withdrawalFor({}) }, em('2027-03-10')), '2027-01-12');
});
