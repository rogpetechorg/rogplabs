// Pedido de devolução na área do cliente: quem pode, até quando, um só aviso para a equipe e nada se perde.
import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { signer } from '../../lib/tokens.mjs';
import { ADMIN_TOKEN, post, setup, until } from '../support.mjs';

const email = 'cliente@example.com', motivo = 'Não tenho tempo agora';
const horas = n => new Date(Date.now() + n * 3600000).toISOString();

async function loja(t, { env = {}, mail = () => Response.json({ data: true }), pedido = {} } = {}) {
  const enviados = [], correio = { mail };
  const lab = await setup({
    env: { ACCESS_MAIL_ALERT_TEMPLATE_ID: '11', ...env },
    handle(url, init) {
      if (!url.endsWith('/api/tx') || JSON.parse(init.body).template_id !== 11) return null;
      enviados.push(JSON.parse(init.body)); return correio.mail();
    },
  });
  t.after(lab.close);
  const id = randomUUID();
  const novo = extra => ({ id, emissor: 'payments', estado: 'pago', valor: 9990, email, nome: 'Marina de Teste', metodo: 'pix', produto: 'kit-teste', titulo: 'Kit de teste', createdAt: horas(-1), paidAt: horas(-1),
    desistencia: { dias: 30, contaDe: 'inicio', inicio: '2099-01-11' }, secretHash: 'x', ...extra });
  await lab.app.storage.create('orders', novo(pedido));
  const cookie = (claims = { k: 'conta' }) => ({ cookie: `labs_acesso=${signer(lab.config.ACCESS_SECRET).sign({ e: email, x: Date.now() + 60000, ...claims })}` });
  const pedir = async (body = { pedido: id, motivo }, headers = cookie()) => { const r = await post(lab.base, '/api/acesso/devolucao', body, headers); return { http: r.status, ...(await r.json()) }; };
  const eu = async (headers = cookie()) => (await fetch(`${lab.base}/api/acesso/eu`, { headers })).json();
  const jobs = async () => (await lab.app.storage.all('outbox')).filter(job => job.topic === 'payments.devolucao');
  const vencer = async () => { for (const job of await jobs()) await lab.app.storage.save('outbox', { ...job, nextAt: new Date(0).toISOString() }); await lab.app.retry(); };
  return { lab, id, novo, enviados, correio, cookie, pedir, eu, jobs, vencer, order: () => lab.app.storage.get('orders', id) };
}

test('dois toques geram um pedido e um aviso, sem dado pessoal, e o acesso continua', async t => {
  const s = await loja(t);
  const [antes] = (await s.eu()).compras;
  assert.deepEqual([antes.podeDevolver, antes.desistenciaAte, antes.devolucaoPedidaEm], [true, '2099-02-10', undefined]);
  const toques = await Promise.all([s.pedir(), s.pedir(), s.pedir({ pedido: s.id, motivo: 'outro' })]);
  assert.deepEqual(toques.map(r => r.http).sort(), [200, 200, 201]);
  assert.equal(new Set(toques.map(r => r.devolucaoPedidaEm)).size, 1);
  await until(async () => (await s.order()).devolucaoPedida.avisadaEm);
  await s.vencer(); await s.pedir();
  assert.equal(s.enviados.length, 1); assert.equal((await s.jobs()).length, 1);
  const [aviso] = s.enviados;
  assert.equal(aviso.subscriber_email, 'alertas@rogpe.tech'); assert.equal(aviso.content_type, 'plain');
  assert.deepEqual(Object.keys(aviso.data).sort(), ['pedido', 'pedidoEm', 'prazo', 'regra', 'valor']);
  assert.equal(aviso.data.regra, antes.regraDesistencia); assert.match(aviso.data.regra, /^Dá para desistir em até 30 dias depois do início da turma\. /);
  assert.deepEqual([aviso.data.pedido, aviso.data.prazo, aviso.data.valor.replace(/\s/g, ' ')], [s.id, '10/02/2099', 'R$ 99,90']);
  assert.match(aviso.data.pedidoEm, /^\d{2}\/\d{2}\/\d{4}$/);
  assert.doesNotMatch(JSON.stringify(s.enviados), /cliente@|Marina|tempo agora/);
  const order = await s.order();
  assert.equal(order.estado, 'pago'); assert.equal(order.devolucaoPedida.motivo, motivo);
  // O motivo aparece para a administração, não na resposta do cliente.
  const { pedidos: [linha] } = await (await s.lab.admin('GET', '/pedidos')).json();
  assert.equal(linha.devolucaoPedida.motivo, motivo);
  const conta = await s.eu();
  assert.equal(conta.nome, 'Marina'); assert.equal(conta.compras[0].podeDevolver, false); assert.doesNotMatch(JSON.stringify(conta), /tempo agora/);
});

test('o pedido fica gravado se o e-mail falhar, e o aviso repete até sair, sem limite de tentativas', async t => {
  const s = await loja(t, { mail: () => { throw new Error('fora do ar'); } });
  assert.equal((await s.pedir()).http, 201);
  await until(async () => (await s.jobs())[0]?.attempts === 1);
  assert.ok((await s.order()).devolucaoPedida.em);
  s.correio.mail = () => new Response('', { status: 500 });
  for (let i = 0; i < 15; i++) await s.vencer();
  const [job] = await s.jobs();
  assert.equal(job.state, 'pendente'); assert.ok(job.attempts > 12);
  s.correio.mail = () => Response.json({ data: true });
  const antes = s.enviados.length;
  await s.vencer(); await s.vencer();
  assert.equal(s.enviados.length, antes + 1); assert.equal((await s.jobs())[0].state, 'feito');
});

test('sem o modelo instalado o aviso espera, e a página de saúde mostra que falta', async t => {
  const s = await loja(t, { env: { ACCESS_MAIL_ALERT_TEMPLATE_ID: '' } });
  assert.equal((await s.pedir()).http, 201);
  await until(async () => (await s.jobs())[0]?.attempts === 1);
  assert.equal((await s.jobs())[0].state, 'pendente');
  assert.equal((await (await fetch(`${s.lab.base}/healthz`)).json()).recursos.emailEquipe, false);
});

test('só a compra paga e dentro do prazo pode ser devolvida', async t => {
  const s = await loja(t);
  const salvar = extra => s.lab.app.storage.save('orders', s.novo(extra));
  for (const estado of ['aguardando', 'vencido', 'cancelado', 'em_revisao', 'estornado']) { await salvar({ estado }); assert.equal((await s.pedir()).http, 409, estado); }
  // Fora do prazo: turma começou e o pagamento saiu há mais de 30 dias.
  await salvar({ paidAt: horas(-24 * 60), desistencia: { dias: 30, contaDe: 'inicio', inicio: horas(-24 * 32).slice(0, 10) } });
  assert.equal((await s.eu()).compras[0].podeDevolver, false); assert.equal((await s.pedir()).http, 409);
  // Pagamento depois do início: a mesma turma ainda dá prazo, contado do pagamento.
  await salvar({ paidAt: horas(-24 * 20), desistencia: { dias: 30, contaDe: 'inicio', inicio: horas(-24 * 32).slice(0, 10) } });
  assert.equal((await s.eu()).compras[0].podeDevolver, true);
  // Último dia, incluído.
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(Date.now());
  const inicio = new Date(Date.parse(hoje) - 30 * 86400000).toISOString().slice(0, 10);
  await salvar({ paidAt: horas(-24 * 60), desistencia: { dias: 30, contaDe: 'inicio', inicio } });
  assert.deepEqual([(await s.eu()).compras[0].desistenciaAte, (await s.eu()).compras[0].podeDevolver], [hoje, true]);

});

test('ninguém pede a devolução da compra de outra pessoa', async t => {
  const s = await loja(t);
  assert.equal((await s.pedir(undefined, {})).http, 401);
  assert.equal((await s.pedir(undefined, s.cookie({ k: 'conta', e: 'outra@example.com' }))).http, 404);
  assert.equal((await s.pedir(undefined, s.cookie({ k: 'pedido', r: ['outro-produto'] }))).http, 404);
  for (const pedido of [randomUUID(), '../orders/x', null, 7]) assert.equal((await s.pedir({ pedido })).http, 404);
  assert.deepEqual([await s.jobs(), (await s.order()).devolucaoPedida, s.enviados.length], [[], undefined, 0]);
  assert.deepEqual((await s.eu(s.cookie({ k: 'conta', e: 'outra@example.com' }))).compras, []);
  const longo = await s.pedir({ pedido: s.id, motivo: 'a'.repeat(2000) }, s.cookie({ k: 'pedido', r: ['kit-teste'] }));
  assert.equal(longo.http, 201); assert.equal((await s.order()).devolucaoPedida.motivo.length, 600);
});

test('pedido antigo, sem os campos novos, continua abrindo', async t => {
  const s = await loja(t, { pedido: { desistencia: undefined, nome: undefined, emissor: undefined } });
  const { nome, compras: [compra] } = await s.eu();
  assert.equal(nome, null); assert.equal(compra.podeDevolver, true); assert.equal(compra.devolucaoPedidaEm, undefined);
  assert.equal((await s.pedir({ pedido: s.id })).http, 201);
  assert.deepEqual(Object.keys((await s.order()).devolucaoPedida)[0], 'em');
});

// A volta para a versão anterior: ela não conhece `devolucaoPedida` e regrava o pedido inteiro. Nenhuma escrita pode descartar campo
// que não conhece, e um aviso de tópico desconhecido não pode travar os outros.
test('um campo desconhecido no pedido sobrevive a pagamento, estorno e e-mails, e não impede a leitura', async t => {
  const segredo = randomBytes(32).toString('hex');
  const s = await loja(t, { env: { PAYMENTS_ENABLED: 'false', PAYMENTS_BASE_URL: 'http://127.0.0.1:3100', PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: segredo, PAYMENTS_EXPECTED_PRODUCT_REF: 'labs', PAYMENTS_EXPECTED_ENVIRONMENT: 'development', PAYMENTS_EXPECTED_ACCOUNT_REF: 'lab', ACCESS_MAIL_REFUND_TEMPLATE_ID: '9' } });
  const futuro = { em: horas(0), motivo, detalhe: { novo: true } };
  await s.lab.app.storage.save('orders', s.novo({ campoFuturo: futuro, chargeId: 'chg_volta', paymentSequence: 1, paymentStatus: 'received', refundedCents: 0, chargeAttempted: true,
    paymentIdentity: { origin: 'http://127.0.0.1:3100', productRef: 'labs', environment: 'development', accountRef: 'lab' }, paymentAttempt: { key: `rogplabs-${s.id}`, body: { order_id: s.id, expected_account_ref: 'lab' } } }));
  const raw = JSON.stringify({ charge_id: 'chg_volta', order_id: s.id, amount_cents: 9990, currency: 'BRL', type: 'charge.refunded', sequence: 2, refunded_amount_cents: 9990, version: 1, event_id: randomUUID(), occurred_at: horas(0) });
  const quando = String(Math.floor(Date.now() / 1000));
  const resposta = await fetch(`${s.lab.base}/webhooks/payments`, { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'x-payments-timestamp': quando, 'x-payments-signature': `v1=${createHmac('sha256', segredo).update(`${quando}.`).update(raw).digest('hex')}` } });
  assert.equal(resposta.status, 204);
  await until(async () => (await s.order()).refundMail === 'enviado');
  assert.deepEqual((await s.order()).campoFuturo, futuro);
  const lista = await fetch(`${s.lab.base}/api/admin/pedidos`, { headers: { authorization: `Bearer ${ADMIN_TOKEN}` } });
  assert.equal(lista.status, 200); assert.deepEqual((await lista.json()).pedidos[0].campoFuturo, futuro);
  assert.equal((await s.order()).estado, 'estornado');
});

// A turma muda de data depois da compra: o mesmo dia na área do cliente, no pedido de devolução, no aviso à equipe e na administração.
const dias = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10), mais30 = dia => new Date(Date.parse(dia) + 30 * 86400000).toISOString().slice(0, 10);
const comprada = dias(-32); // turma da compra: começou há 32 dias, então o prazo original já terminou
for (const [caso, atual, aberto] of [['adiada', dias(20), true], ['antecipada', dias(-50), false], ['com a data apagada', null, false]]) {
  test(`turma ${caso} depois da compra`, async t => {
    const s = await loja(t, { pedido: { paidAt: horas(-24 * 60), desistencia: { dias: 30, contaDe: 'inicio', inicio: comprada } } });
    const { versao, criadoEm, atualizadoEm, publicadoEm, estado, arquivosEnviados, ...produto } = await (await s.lab.admin('GET', '/produtos/kit-teste')).json();
    const turma = (inicio, confirma) => s.lab.admin('PUT', '/produtos/kit-teste', { ...produto, prevenda: inicio && { inicio }, ...(confirma && { confirmarAdiamento: inicio }) });
    assert.equal((await turma(comprada, true)).status, 200); assert.equal((await turma(atual, aberto)).status, 200);
    const fim = mais30(aberto ? atual : comprada), gravado = (await s.order()).desistencia;
    const linha = async () => (await (await s.lab.admin('GET', '/pedidos')).json()).pedidos[0].desistenciaAte;
    const conta = await s.eu(); assert.deepEqual([conta.compras[0].desistenciaAte, conta.compras[0].podeDevolver, await linha()], [fim, aberto, fim]);
    const pedido = await s.pedir(); assert.equal(pedido.http, aberto ? 201 : 409);
    if (aberto) {
      assert.equal(pedido.desistenciaAte, fim); assert.equal((await s.pedir()).desistenciaAte, fim);
      await until(async () => (await s.order()).devolucaoPedida.avisadaEm); assert.equal(s.enviados[0].data.prazo, fim.split('-').reverse().join('/'));
    } else assert.deepEqual([await s.jobs(), s.enviados.length], [[], 0]);
    assert.deepEqual((await s.order()).desistencia, gravado, 'o pedido não é regravado');
  });
}
