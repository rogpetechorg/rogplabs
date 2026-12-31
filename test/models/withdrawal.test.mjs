// Prazo de desistência: textos e última data, nas três situações de config/desistencia.json.
import assert from 'node:assert/strict';
import test from 'node:test';
import { RULE, saleDates, presaleTerms, withdrawalDeadline, withdrawalFor } from '../../app/models/withdrawal.mjs';

const rule = contaDe => ({ dias: 7, prevenda: { dias: 30, contaDe } });
const curso = { prevenda: { inicio: '2027-01-11' } };
const antes = Date.parse('2026-12-29T15:00:00Z');
const prazo = (product, paidAt, r) => withdrawalDeadline({ paidAt, desistencia: withdrawalFor(product, Date.parse(paidAt), r) }, r);

test('sem a data de início da contagem definida, vale a regra geral e nada novo é anunciado', () => {
  for (const value of [null, undefined, '', 'outra', 'toString']) {
    assert.equal(presaleTerms(rule(value)), null); assert.deepEqual(saleDates(curso, antes, rule(value)), { inicio: '2027-01-11', desistencia: '2027-01-05' });
    assert.equal(prazo(curso, '2026-12-29T15:00:00Z', rule(value)), '2027-01-05');
  }
  assert.ok([null, 'pagamento', 'inicio'].includes(RULE.prevenda.contaDe));
  assert.ok(RULE.dias >= 7 && RULE.prevenda.dias >= RULE.dias);
});

test('30 dias do início da turma', () => {
  const r = rule('inicio');
  assert.equal(presaleTerms(r), 'Na pré-venda, você pode desistir em até 30 dias depois do início da turma.');
  assert.deepEqual(saleDates(curso, antes, r), { inicio: '2027-01-11', desistencia: '2027-02-10' });
  assert.equal(prazo(curso, '2026-12-29T15:00:00Z', r), '2027-02-10');
});

test('30 dias do pagamento', () => {
  const r = rule('pagamento');
  assert.equal(presaleTerms(r), 'Na pré-venda, você pode desistir em até 30 dias depois do pagamento.');
  assert.equal(saleDates(curso, antes, r).desistencia, '2027-01-28');
  assert.equal(prazo(curso, '2026-12-29T15:00:00Z', r), '2027-01-28');
});

test('a pré-venda acaba no dia do início, no horário de Brasília', () => {
  for (const contaDe of ['inicio', 'pagamento']) {
    const vespera = Date.parse('2027-01-11T02:59:00Z'), dia = Date.parse('2027-01-11T03:00:00Z');
    assert.equal(withdrawalFor(curso, vespera, rule(contaDe)).dias, 30);
    assert.deepEqual(withdrawalFor(curso, dia, rule(contaDe)), { dias: 7, contaDe: 'pagamento' });
    assert.deepEqual(saleDates(curso, dia, rule(contaDe)), { inicio: null, desistencia: '2027-01-18' });
    assert.deepEqual(withdrawalFor({}, antes, rule(contaDe)), { dias: 7, contaDe: 'pagamento' });
  }
});

test('o prazo fica no pedido, conta o dia de Brasília e nunca é menor que 7 dias do pagamento', () => {
  const pedido = { paidAt: '2027-01-01T01:00:00Z', desistencia: { dias: 30, contaDe: 'pagamento' } };
  assert.equal(withdrawalDeadline(pedido, rule(null)), '2027-01-30');
  assert.equal(withdrawalDeadline({ paidAt: '2027-03-01T12:00:00Z', desistencia: { dias: 30, contaDe: 'inicio', inicio: '2027-01-11' } }), '2027-03-08');
  assert.equal(withdrawalDeadline({ paidAt: '2026-12-27T12:00:00Z' }), '2027-01-03');
  assert.equal(withdrawalDeadline({ desistencia: { dias: 30, contaDe: 'pagamento' } }), undefined);
});

test('o dia mostrado antes da compra é o mesmo que o pedido pago recebe', () => {
  for (const agora of ['2026-12-29T15:00:00Z', '2027-01-11T02:59:00Z', '2027-01-11T03:00:00Z', '2027-03-01T12:00:00Z']) {
    assert.equal(saleDates(curso, Date.parse(agora)).desistencia, prazo(curso, agora, RULE), agora);
  }
});
