import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { verifyPaymentEvent } from '../../app/services/payments.mjs';
import { createGrants } from '../../app/models/grant.mjs';
import { createLocks } from '../../lib/locks.mjs';
import { setup, post } from '../support.mjs';

const signing = randomBytes(32).toString('hex');
const buyer = { produto: 'kit-teste', nome: 'Comprador Fictício', email: 'piloto@example.test', cpfCnpj: '529.982.247-25', metodo: 'pix', aceite: true };

test('assinatura Payments usa bytes originais e aceita os limites inclusivos da janela', () => {
  const now = 1798010000;
  const raw = Buffer.from('{ "nome": "São Paulo" }');
  for (const delta of [-301, -300, 0, 300, 301]) {
    const timestamp = String(now + delta);
    const signature = `v1=${createHmac('sha256', signing).update(`${timestamp}.`).update(raw).digest('hex')}`;
    assert.equal(verifyPaymentEvent(signing, raw, timestamp, signature, now), Math.abs(delta) <= 300);
    assert.equal(verifyPaymentEvent(signing, Buffer.from('{"nome":"São Paulo"}'), timestamp, signature, now), false);
  }
});

test('Payments grava a rota antes do envio e consulta a mesma cobrança após perder o recibo', async t => {
  const id = randomUUID();
  const secret = randomBytes(32).toString('hex');
  const headers = { 'x-idempotency-key': id, 'x-pedido-segredo': secret };
  const charge = { charge_id: 'chg_local', order_id: id, sequence: 0, status: 'pending', amount_cents: 3900, currency: 'BRL' };
  let submissions = 0, lab;
  lab = await setup({
    env: { PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: 'http://127.0.0.1:3100', PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: signing },
    async handle(url, init) {
      if (!url.startsWith('http://127.0.0.1:3100/')) return null;
      const current = await lab.app.storage.get('orders', id);
      assert.equal(current.emissor, 'payments');
      assert.equal(current.valor, charge.amount_cents);
      if (init.method === 'PUT') return Response.json({ customer_ref: current.customerRef, status: 'linked' }, { status: 201 });
      if (init.method === 'POST') {
        submissions++;
        assert.equal(current.chargeAttempted, true);
        assert.equal(init.headers['idempotency-key'], `rogplabs-${id}`);
        assert.equal(JSON.parse(init.body).amount_cents, charge.amount_cents);
        throw new Error('simulação de resposta perdida');
      }
      return Response.json(charge);
    },
  });
  t.after(lab.close);
  assert.equal((await post(lab.base, '/api/pedidos', { ...buyer, valor: 1 }, headers)).status, 202);
  const unauthorized = await post(lab.base, '/api/pedidos', buyer, { 'x-idempotency-key': id });
  assert.equal(unauthorized.status, 409);
  const recovered = await fetch(`${lab.base}/api/pedidos/${id}`, { headers });
  assert.equal((await recovered.json()).estado, 'aguardando');
  const same = await post(lab.base, '/api/pedidos', buyer, headers);
  assert.equal(same.status, 200);
  assert.equal((await same.json()).segredo, secret);
  assert.equal(submissions, 1);
  assert.equal(lab.asaas.charges, 0);
});

test('revogação de um pedido mantém outra concessão do mesmo produto', async t => {
  const lab = await setup();
  t.after(lab.close);
  const grants = createGrants({ store: lab.app.storage, locked: createLocks() });
  const first = randomUUID(), second = randomUUID();
  for (const id of [first, second, first]) await grants.grant(buyer.email, buyer.produto, id);
  assert.equal(await grants.revoke(buyer.email, buyer.produto, first), true);
  assert.equal((await grants.get(buyer.email)).produtos[buyer.produto].origem, second);
  assert.equal(await grants.revoke(buyer.email, buyer.produto, first), false);
  assert.equal(await grants.revoke(buyer.email, buyer.produto, second), true);
  assert.equal(await grants.has(buyer.email, buyer.produto), false);
});

test('vínculo de cliente em processamento devolve posse e repete apenas com autorização', async t => {
  const id = randomUUID();
  let links = 0, charges = 0;
  const lab = await setup({
    env: { PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: 'http://127.0.0.1:3100', PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: signing },
    async handle(url, init) {
      if (!url.startsWith('http://127.0.0.1:3100/')) return null;
      if (init.method === 'PUT') {
        const status = ++links === 1 ? 202 : 200;
        return Response.json({ customer_ref: url.split('/').at(-1), status: status === 202 ? 'processing' : 'linked' }, { status });
      }
      charges++;
      return Response.json({ charge_id: 'chg_pending', order_id: id, sequence: 0, status: 'pending', amount_cents: 3900, currency: 'BRL' }, { status: 201 });
    },
  });
  t.after(lab.close);
  const headers = { 'x-idempotency-key': id };
  const first = await post(lab.base, '/api/pedidos', buyer, headers);
  assert.equal(first.status, 202);
  const order = await first.json();
  assert.equal(order.repetir, true);
  assert.equal((await post(lab.base, '/api/pedidos', buyer, headers)).status, 409);
  assert.equal((await post(lab.base, '/api/pedidos', buyer, { ...headers, 'x-pedido-segredo': order.segredo })).status, 201);
  assert.equal(charges, 1);
});

test('outbox conserva em revisão uma tentativa de e-mail cuja resposta se perdeu', async t => {
  const id = randomUUID();
  let deliveries = 0;
  const lab = await setup({
    async handle(url) {
      if (!url.endsWith('/api/tx')) return null;
      deliveries++;
      throw new Error('simulação de resposta perdida após envio');
    },
  });
  t.after(lab.close);
  await lab.app.storage.create('orders', { id, emissor: 'payments', estado: 'pago', email: buyer.email });
  const queued = await lab.app.outbox.enqueue('payments.entrega', id);
  const failed = await lab.app.outbox.process(queued.id);
  assert.equal(failed.lastError, 'entrega_incerta_revisao');
  assert.equal((await lab.app.storage.get('orders', id)).mailDelivery, 'revisao');
  await lab.app.outbox.retry(queued.id);
  assert.equal((await lab.app.outbox.process(queued.id)).lastError, 'entrega_incerta_revisao');
  assert.equal(deliveries, 1);
});

test('contestação suspende só a compra afetada e exige GET atual para reativar', async t => {
  const id = randomUUID(), independent = randomUUID();
  const identity = { charge_id: 'chg_dispute', order_id: id, amount_cents: 3900, currency: 'BRL' };
  let upstream;
  const lab = await setup({
    env: { PAYMENTS_BASE_URL: 'http://127.0.0.1:3100', PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: signing },
    async handle(url) {
      if (!url.startsWith('http://127.0.0.1:3100/')) return null;
      return Response.json({ ...identity, ...upstream });
    },
  });
  t.after(lab.close);
  const grants = createGrants({ store: lab.app.storage, locked: createLocks() });
  await grants.grant(buyer.email, buyer.produto, id);
  await grants.grant(buyer.email, buyer.produto, independent);
  await lab.app.storage.create('orders', {
    id, emissor: 'payments', estado: 'pago', valor: 3900, email: buyer.email, produto: buyer.produto, paidAt: new Date().toISOString(),
    chargeId: identity.charge_id, paymentSequence: 1, paymentStatus: 'confirmed', refundedCents: 500,
  });
  const send = (status, sequence, total = 500) => {
    const raw = JSON.stringify({ ...identity, version: 1, sequence, event_id: randomUUID(), type: `charge.${status}`,
      refunded_amount_cents: total, occurred_at: new Date().toISOString() });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = `v1=${createHmac('sha256', signing).update(`${timestamp}.`).update(raw).digest('hex')}`;
    return fetch(`${lab.base}/webhooks/payments`, { method: 'POST', body: raw,
      headers: { 'content-type': 'application/json', 'x-payments-timestamp': timestamp, 'x-payments-signature': signature } });
  };
  const purchase = () => lab.app.storage.get('orders', id);
  const entitlement = async () => (await grants.get(buyer.email)).produtos[buyer.produto];
  assert.equal((await send('disputed', 2)).status, 204);
  assert.equal((await purchase()).paymentSuspended, true);
  assert.equal((await entitlement()).origem, independent);
  assert.equal((await send('confirmed', 1)).status, 204);
  assert.equal((await entitlement()).adicionais, undefined);

  upstream = { status: 'confirmed', sequence: 3, refunded_amount_cents: 500, review_required: true };
  assert.equal((await send('confirmed', 3)).status, 503);
  assert.equal((await purchase()).paymentSuspended, true);
  assert.equal((await entitlement()).adicionais, undefined);

  upstream = { status: 'received', sequence: 3, refunded_amount_cents: 500 };
  assert.equal((await send('received', 3)).status, 204);
  assert.equal((await purchase()).paymentSuspended, false);
  assert.equal((await entitlement()).adicionais[0].origem, id);
  assert.deepEqual((await lab.app.storage.all('outbox')).filter(job => job.topic === 'payments.entrega'), []);
  assert.deepEqual((await lab.app.storage.all('events')).filter(event => event.name === 'payment_confirmed'), []);

  assert.equal((await send('refunded', 4, 3900)).status, 204);
  assert.equal((await send('received', 3)).status, 204);
  assert.equal((await purchase()).estado, 'estornado');
  assert.equal((await entitlement()).origem, independent);
  assert.equal((await entitlement()).adicionais, undefined);
});
