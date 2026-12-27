// Limite por minuto do Pay (429 rate_limited): nenhuma chamada recusada pode prender o pedido, esconder o Pix
// ou criar uma segunda cobrança.
import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { setup, post } from '../support.mjs';

const signing = randomBytes(32).toString('hex');
const pay = 'http://127.0.0.1:3100';
const env = {
  PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: pay, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: signing,
  PAYMENTS_EXPECTED_PRODUCT_REF: 'labs', PAYMENTS_EXPECTED_ENVIRONMENT: 'development', PAYMENTS_EXPECTED_ACCOUNT_REF: 'lab',
};
const buyer = { produto: 'kit-teste', nome: 'Comprador Fictício', email: 'limite@example.test', cpfCnpj: '529.982.247-25', metodo: 'pix', aceite: true };
const limited = (seconds = '20') => Response.json({ code: 'rate_limited', retryable: true }, { status: 429, headers: { 'retry-after': seconds } });

// Pay de teste: `fail[etapa]` troca a resposta daquela etapa. Só guarda a cobrança que aceitou.
async function shop(t) {
  const id = randomUUID(), secret = randomBytes(32).toString('hex');
  const headers = { 'x-idempotency-key': id, 'x-pedido-segredo': secret };
  const calls = [], sent = [], fail = {};
  const state = { status: 'pending', sequence: 0 };
  let charge, offset = 0;
  const now = Date.now;
  t.mock.method(Date, 'now', () => now() + offset);
  const lab = await setup({
    env,
    async handle(url, init) {
      if (!url.startsWith(`${pay}/`)) return null;
      const step = url.endsWith('/v1/account') ? 'account' : init.method === 'PUT' ? 'customer'
        : url.endsWith('/verify') ? 'verify' : init.method === 'POST' ? 'issue' : 'charge';
      calls.push(step);
      if (step === 'issue') sent.push({ key: init.headers['idempotency-key'], body: init.body });
      const reply = fail[step]?.();
      if (reply) return reply;
      if (step === 'account') return Response.json({ product_ref: 'labs', environment: 'development', account_ref: 'lab', available: true, allowed_methods: ['pix'] });
      if (step === 'customer') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: 'lab', status: 'linked' });
      if (step === 'issue') charge = { charge_id: 'chg_limite', order_id: id, amount_cents: 3900, currency: 'BRL', account_ref: 'lab' };
      if (!charge) return Response.json({ code: 'not_found' }, { status: 404 });
      if (step === 'verify') return Response.json({ ...charge, attempt_verified: true });
      return Response.json({ ...charge, ...state, pix: { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: '2099-01-01T00:00:00Z' } }, { status: step === 'issue' ? 201 : 200 });
    },
  });
  t.after(lab.close);
  return {
    lab, id, calls, sent, fail, state,
    advance: seconds => { offset += seconds * 1000; },
    buy: async () => { const r = await post(lab.base, '/api/pedidos', buyer, headers); return { http: r.status, ...(await r.json()) }; },
    poll: async () => (await fetch(`${lab.base}/api/pedidos/${id}`, { headers })).json(),
    order: () => lab.app.storage.get('orders', id),
    methods: async () => (await (await fetch(`${lab.base}/healthz`)).json()).recursos.metodos,
    notify(status, sequence) {
      const raw = JSON.stringify({ charge_id: 'chg_limite', order_id: id, amount_cents: 3900, currency: 'BRL', type: `charge.${status}`, sequence, version: 1, event_id: randomUUID(), occurred_at: new Date().toISOString() });
      const timestamp = String(Math.floor(Date.now() / 1000));
      return fetch(`${lab.base}/webhooks/payments`, { method: 'POST', body: raw, headers: {
        'content-type': 'application/json', 'x-payments-timestamp': timestamp,
        'x-payments-signature': `v1=${createHmac('sha256', signing).update(`${timestamp}.`).update(raw).digest('hex')}`,
      } });
    },
  };
}

for (const step of ['account', 'customer', 'issue']) {
  test(`429 na emissão (${step}): o pedido continua repetível e gera uma cobrança só`, async t => {
    const s = await shop(t);
    assert.deepEqual(await s.methods(), ['pix']);
    s.fail[step] = () => limited();
    const first = await s.buy();
    assert.equal(first.http, 202);
    assert.equal(first.estado, 'processando');
    assert.equal(first.repetir, true);
    assert.ok(first.aguardar > 0 && first.aguardar <= 20);
    assert.equal((await s.poll()).repetir, true);

    // Antes do prazo do Retry-After a loja não chama o Pay.
    const before = s.calls.length;
    assert.equal((await s.buy()).repetir, true);
    assert.equal(s.calls.length, before);

    delete s.fail[step]; s.advance(21);
    const second = await s.buy();
    assert.equal(second.http, 201);
    assert.equal(second.estado, 'aguardando');
    assert.equal(second.pix.copiaECola, '000201PIX');
    assert.equal(second.aguardar, undefined);
    assert.equal(s.sent.length, step === 'issue' ? 2 : 1);
    for (const attempt of s.sent) assert.deepEqual(attempt, s.sent[0]);
    assert.equal(s.lab.asaas.charges, 0);
  });
}

test('429 sem o código do Pay, 503 e resposta perdida na emissão continuam incertos: só /verify, sem novo envio', async t => {
  for (const reply of [
    () => new Response('muitas requisições', { status: 429, headers: { 'retry-after': '1' } }),
    () => Response.json({ code: 'unavailable', retryable: true }, { status: 503 }),
    () => { throw new Error('simulação de resposta perdida'); },
  ]) {
    const s = await shop(t);
    s.fail.issue = reply;
    const first = await s.buy();
    assert.equal(first.estado, 'em_revisao');
    assert.equal(first.repetir, undefined);
    delete s.fail.issue; s.advance(70);
    await s.buy();
    assert.ok(s.calls.includes('verify'));
    assert.equal(s.sent.length, 1);
    t.mock.restoreAll();
  }
});

for (const step of ['account', 'charge']) {
  test(`429 na consulta durante a espera (${step}): o QR Code continua e a confirmação chega depois`, async t => {
    const s = await shop(t);
    assert.equal((await s.buy()).estado, 'aguardando');
    s.fail[step] = () => limited();
    const waiting = await s.poll();
    assert.equal(waiting.estado, 'aguardando');
    assert.equal(waiting.pix.copiaECola, '000201PIX');
    assert.equal((await s.order()).paymentReview, false);

    const before = s.calls.length;
    s.advance(6);
    assert.equal((await s.poll()).pix.copiaECola, '000201PIX');
    assert.equal(s.calls.length, before);

    delete s.fail[step]; s.advance(20);
    Object.assign(s.state, { status: 'received', sequence: 1 });
    assert.equal((await s.poll()).estado, 'pago');
  });
}

test('429 no /verify mantém a tentativa incerta e a prova posterior recupera a cobrança', async t => {
  const s = await shop(t);
  await s.buy();
  const { chargeId, pix, ...lost } = await s.order();
  await s.lab.app.storage.save('orders', { ...lost, estado: 'processando' });
  s.fail.verify = () => limited();
  s.advance(6);
  assert.equal((await s.poll()).estado, 'processando');
  assert.equal((await s.order()).chargeAttempted, true);
  delete s.fail.verify; s.advance(21);
  assert.equal((await s.poll()).estado, 'aguardando');
  assert.equal(s.sent.length, 1);
});

test('429 ao conferir um evento devolve 503 sem mudar o pedido e a reentrega confirma uma vez', async t => {
  const s = await shop(t);
  await s.buy();
  Object.assign(s.state, { status: 'received', sequence: 1 });
  s.fail.charge = () => limited();
  assert.equal((await s.notify('received', 1)).status, 503);
  assert.equal((await s.order()).estado, 'aguardando');
  assert.deepEqual(await s.lab.app.storage.all('grants'), []);
  delete s.fail.charge; s.advance(21);
  assert.equal((await s.notify('received', 1)).status, 204);
  assert.equal((await s.notify('received', 1)).status, 204);
  assert.equal((await s.order()).estado, 'pago');
  assert.equal((await s.lab.app.storage.all('grants')).length, 1);
  // Compra paga não volta para revisão por causa do limite.
  s.fail.charge = () => limited(); s.advance(10);
  assert.equal((await s.poll()).estado, 'pago');
});

test('429 na consulta dos métodos mantém a compra aberta por cinco minutos e respeita o prazo', async t => {
  const s = await shop(t);
  assert.deepEqual(await s.methods(), ['pix']);
  s.fail.account = () => limited('60');
  s.advance(61);
  for (let i = 0; i < 3; i++) assert.deepEqual(await s.methods(), ['pix']);
  assert.equal(s.calls.length, 2);
  s.advance(240);
  assert.deepEqual(await s.methods(), []);
});

test('prazo vencido antes de qualquer cobrança encerra o pedido, e o próximo nasce com outra chave', async t => {
  const s = await shop(t);
  s.fail.issue = () => limited();
  assert.equal((await s.buy()).repetir, true);
  delete s.fail.issue; s.advance(3 * 86400);
  const before = s.calls.length;
  const late = await s.buy();
  assert.equal(late.estado, 'vencido');
  assert.equal(late.semCobranca, true);
  assert.equal(late.repetir, undefined);
  assert.equal(s.calls.filter((step, i) => i >= before && step !== 'account').length, 0);
  assert.equal(s.sent.length, 1);
  assert.equal((await s.poll()).estado, 'vencido');
  // Três dias sem consulta: a primeira leitura dos métodos renova em segundo plano.
  while (!(await s.methods()).length) await new Promise(resolve => setTimeout(resolve, 10));
  const fresh = await post(s.lab.base, '/api/pedidos', buyer, { 'x-idempotency-key': randomUUID(), 'x-pedido-segredo': randomBytes(32).toString('hex') });
  assert.equal(fresh.status, 202); // o Pay de teste só conhece o primeiro pedido
  assert.notEqual(s.sent[1].key, s.sent[0].key);
});

test('dia que vira durante o envio: o 422 do Pay encerra o pedido; outro 422 continua em revisão', async t => {
  for (const [days, estado] of [[3, 'vencido'], [0, 'em_revisao']]) {
    const s = await shop(t);
    s.fail.issue = () => { s.advance(days * 86400); return Response.json({ code: 'invalid_request' }, { status: 422 }); };
    const reply = await s.buy();
    assert.equal(reply.estado, estado);
    assert.equal(reply.semCobranca, days ? true : undefined);
    t.mock.restoreAll();
  }
});
