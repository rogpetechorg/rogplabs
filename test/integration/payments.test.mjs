import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadConfig } from '../../config/environment.mjs';
import { verifyPaymentEvent } from '../../app/services/payments.mjs';
import { withdrawalDeadline } from '../../app/models/withdrawal.mjs';
import { createGrants } from '../../app/models/grant.mjs';
import { createLocks } from '../../lib/locks.mjs';
import { setup, post } from '../support.mjs';

const signing = randomBytes(32).toString('hex');
const payOrigin = 'http://127.0.0.1:3100';
const payIdentity = { origin: payOrigin, productRef: 'labs', environment: 'development', accountRef: 'lab' };
const payEnv = {
  PAYMENTS_BASE_URL: payOrigin, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: signing,
  PAYMENTS_EXPECTED_PRODUCT_REF: 'labs', PAYMENTS_EXPECTED_ENVIRONMENT: 'development', PAYMENTS_EXPECTED_ACCOUNT_REF: 'lab',
};
const accountReply = () => Response.json({ product_ref: 'labs', environment: 'development', account_ref: 'lab', available: true, allowed_methods: ['pix', 'credit_card'] });
function signedEvent(lab, fields) {
  const raw = JSON.stringify({ ...fields, version: 1, event_id: randomUUID(), occurred_at: new Date().toISOString() });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `v1=${createHmac('sha256', signing).update(`${timestamp}.`).update(raw).digest('hex')}`;
  return fetch(`${lab.base}/webhooks/payments`, { method: 'POST', body: raw,
    headers: { 'content-type': 'application/json', 'x-payments-timestamp': timestamp, 'x-payments-signature': signature } });
}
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
  const charge = { charge_id: 'chg_local', order_id: id, sequence: 0, status: 'pending', amount_cents: 3900, currency: 'BRL', account_ref: 'lab' };
  let submissions = 0, lab;
  lab = await setup({
    env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
    async handle(url, init) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return accountReply();
      const current = await lab.app.storage.get('orders', id);
      assert.equal(current.emissor, 'payments');
      assert.equal(current.valor, charge.amount_cents);
      if (init.method === 'PUT') return Response.json({ customer_ref: current.customerRef, account_ref: 'lab', status: 'linked' }, { status: 201 });
      if (url.endsWith('/v1/account')) return accountReply();
      if (url.endsWith('/verify')) {
        assert.equal(init.headers['idempotency-key'], current.paymentAttempt.key);
        assert.deepEqual(JSON.parse(init.body), current.paymentAttempt.body);
        return Response.json({ attempt_verified: true, order_id: id, charge_id: charge.charge_id, account_ref: 'lab' });
      }
      if (init.method === 'POST') {
        submissions++;
        assert.equal(current.chargeAttempted, true);
        assert.equal(current.customerAccountRef, 'lab');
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
    env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
    async handle(url, init) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return accountReply();
      if (init.method === 'PUT') {
        const status = ++links === 1 ? 202 : 200;
        return Response.json({ customer_ref: url.split('/').at(-1), account_ref: 'lab', status: status === 202 ? 'reconciliation_required' : 'linked' }, { status });
      }
      charges++;
      return Response.json({ charge_id: 'chg_pending', order_id: id, sequence: 0, status: 'pending', amount_cents: 3900, currency: 'BRL', account_ref: 'lab' }, { status: 201 });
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
    env: payEnv,
    async handle(url) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return accountReply();
      return Response.json({ ...identity, account_ref: 'lab', ...upstream });
    },
  });
  t.after(lab.close);
  const grants = createGrants({ store: lab.app.storage, locked: createLocks() });
  await grants.grant(buyer.email, buyer.produto, id);
  await grants.grant(buyer.email, buyer.produto, independent);
  await lab.app.storage.create('orders', {
    id, emissor: 'payments', estado: 'pago', valor: 3900, email: buyer.email, produto: buyer.produto, paidAt: new Date().toISOString(),
    chargeId: identity.charge_id, paymentSequence: 1, paymentStatus: 'confirmed', refundedCents: 500, chargeAttempted: true,
    paymentIdentity: payIdentity, paymentAttempt: { key: `rogplabs-${id}`, body: { order_id: id, expected_account_ref: 'lab' } },
  });
  const send = (status, sequence, total = 500) => signedEvent(lab, {
    ...identity, sequence, type: `charge.${status}`, refunded_amount_cents: total,
  });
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

// Pedido já pago; `mail` responde ao envio do aviso (template 9). O link de acesso usa o template 7.
async function pagoParaEstornar(t, { env = {}, mail = () => Response.json({ data: true }) } = {}) {
  const id = randomUUID(), sent = [];
  const identity = { charge_id: 'chg_reembolso', order_id: id, amount_cents: 3900, currency: 'BRL' };
  const lab = await setup({
    env: { ...payEnv, ACCESS_MAIL_REFUND_TEMPLATE_ID: '9', ...env },
    async handle(url, init) {
      if (!url.endsWith('/api/tx')) return null;
      sent.push(JSON.parse(init.body)); return mail();
    },
  });
  t.after(lab.close);
  await lab.app.storage.create('orders', {
    id, emissor: 'payments', estado: 'pago', valor: 3900, email: buyer.email, produto: buyer.produto, titulo: 'Kit de teste', paidAt: new Date().toISOString(),
    chargeId: identity.charge_id, paymentSequence: 1, paymentStatus: 'received', refundedCents: 0, chargeAttempted: true,
    paymentIdentity: payIdentity, paymentAttempt: { key: `rogplabs-${id}`, body: { order_id: id, expected_account_ref: 'lab' } },
  });
  const send = (status, sequence, total) => signedEvent(lab, { ...identity, sequence, type: `charge.${status}`, refunded_amount_cents: total });
  const job = async () => (await lab.app.storage.all('outbox')).find(entry => entry.topic === 'payments.reembolso');
  const settled = async () => { for (let i = 0; i < 100; i++) { const entry = await job(); if (entry && (entry.state !== 'pendente' || entry.attempts)) return entry; await new Promise(r => setTimeout(r, 20)); } throw new Error('aviso não processado'); };
  return { id, lab, sent, send, job, settled, order: () => lab.app.storage.get('orders', id) };
}

test('reembolso total avisa o comprador uma única vez, com recurso, valor e pedido', async t => {
  const refund = await pagoParaEstornar(t);
  assert.equal((await refund.send('disputed', 2, 0)).status, 204);
  assert.equal(await refund.job(), undefined); assert.equal(refund.sent.length, 0);
  for (let i = 0; i < 3; i++) assert.equal((await refund.send('refunded', 3, 3900)).status, 204);
  assert.equal((await refund.settled()).state, 'feito');
  await refund.lab.app.retry();
  assert.equal(refund.sent.length, 1);
  const [message] = refund.sent;
  assert.equal(message.content_type, 'html'); // aviso sem link de acesso
  assert.deepEqual([message.subscriber_email, message.template_id, message.from_email, message.headers], [buyer.email, 9, 'rogpLabs <loja@example.com>', [{ 'Reply-To': 'contato@example.com' }]]);
  assert.deepEqual({ ...message.data, valor: message.data.valor.replace(/\s/g, ' ') }, { titulo: 'Kit de teste', valor: 'R$ 39,00', pedido: refund.id });
  const order = await refund.order(); assert.deepEqual([order.estado, order.refundMail], ['estornado', 'enviado']);
});

test('sem o modelo o reembolso encerra o acesso sem aviso, e resposta incerta do e-mail não é repetida', async t => {
  const off = await pagoParaEstornar(t, { env: { ACCESS_MAIL_REFUND_TEMPLATE_ID: '' } });
  assert.equal((await off.send('refunded', 2, 3900)).status, 204);
  assert.equal((await off.settled()).state, 'ignorado'); assert.equal(off.sent.length, 0);
  assert.equal((await off.order()).estado, 'estornado');
  assert.equal((await (await fetch(`${off.lab.base}/healthz`)).json()).recursos.emailReembolso, false);

  const lost = await pagoParaEstornar(t, { mail: () => new Response('', { status: 502 }) });
  assert.equal((await lost.send('refunded', 2, 3900)).status, 204);
  const job = await lost.settled(); assert.equal(job.lastError, 'aviso_incerto_revisao');
  await lost.lab.app.storage.save('outbox', { ...job, nextAt: new Date(0).toISOString() });
  await lost.lab.app.retry();
  assert.equal(lost.sent.length, 1); assert.equal((await lost.order()).refundMail, 'revisao');
});

test('troca de vínculo entre leitura e POST mantém o pedido em revisão', async t => {
  const id = randomUUID();
  const secret = randomBytes(32).toString('hex');
  let submitted, accountChecks = 0;
  const lab = await setup({
    env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
    async handle(url, init) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) {
        accountChecks++;
        return accountReply();
      }
      if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: 'lab', status: 'linked' }, { status: 201 });
      if (init.method === 'POST') {
        submitted = JSON.parse(init.body);
        if (submitted.expected_account_ref === 'lab') return Response.json({ code: 'account_mismatch' }, { status: 409 });
      }
      return Response.json({ charge_id: 'chg_unexpected', order_id: id, sequence: 1, status: 'received',
        amount_cents: 3900, currency: 'BRL', account_ref: 'lab-alt' }, { status: 201 });
    },
  });
  t.after(lab.close);
  const response = await post(lab.base, '/api/pedidos', buyer, { 'x-idempotency-key': id, 'x-pedido-segredo': secret });
  assert.equal(response.status, 202);
  assert.equal((await response.json()).estado, 'em_revisao');
  assert.equal(submitted.expected_account_ref, 'lab');
  assert.equal(accountChecks, 2); // vitrine e conferência antes do envio
  assert.deepEqual(await lab.app.storage.all('grants'), []);
});

test('PUT fixa a conta já persistida e uma resposta incompatível bloqueia o replay de emissão', async t => {
  const cases = [
    [409, { code: 'account_mismatch' }],
    [201, { account_ref: 'lab-alt', status: 'linked' }],
    [200, { status: 'linked' }],
    [202, { account_ref: 'lab-alt', status: 'processing' }],
    [201, { account_ref: 'lab', customer_ref: 'outro-cliente', status: 'linked' }],
  ];
  let reply, lab;
  const puts = [], charges = [];
  let orderId;
  lab = await setup({
    env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
    async handle(url, init) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return accountReply();
      if (init.method === 'PUT') {
        const persisted = await lab.app.storage.get('orders', orderId);
        puts.push({ body: JSON.parse(init.body), persisted, path: new URL(url).pathname });
        return Response.json({ customer_ref: persisted.customerRef, ...reply[1] }, { status: reply[0] });
      }
      charges.push(init.method);
      return Response.json({}, { status: 409 });
    },
  });
  t.after(lab.close);
  for (const [status, payload] of cases) {
    reply = [status, payload];
    orderId = randomUUID();
    const headers = { 'x-idempotency-key': orderId, 'x-pedido-segredo': randomBytes(32).toString('hex') };
    const candidate = { ...buyer, expected_account_ref: 'lab-alt' };
    const response = await post(lab.base, '/api/pedidos', candidate, headers);
    assert.equal(response.status, 202);
    assert.equal((await response.json()).estado, 'em_revisao');
    const before = puts.length;
    const replay = await post(lab.base, '/api/pedidos', candidate, headers);
    assert.equal((await replay.json()).estado, 'em_revisao');
    assert.equal(puts.length, before);
    const sent = puts.at(-1), order = await lab.app.storage.get('orders', orderId);
    assert.equal(sent.body.expected_account_ref, sent.persisted.paymentIdentity.accountRef);
    assert.equal(sent.path, `/v1/customers/${order.customerRef}`);
    assert.equal(order.paymentIdentity.accountRef, 'lab');
    assert.equal(order.chargeAttempted, undefined);
    assert.equal(order.customerLinked, undefined);
    assert.equal(order.chargeId, undefined);
  }
  assert.equal(puts.length, cases.length);
  assert.deepEqual(charges, []);
  assert.deepEqual(await lab.app.storage.all('grants'), []);
});

test('documento recusado pelo Pay: erro no campo, nada preso em revisão, e outra tentativa vende', async t => {
  let recusa = null, orderId;
  const puts = [], emissoes = [];
  const lab = await setup({
    env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
    async handle(url, init) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return accountReply();
      const customer_ref = url.split('/').at(-1);
      if (init.method === 'PUT') {
        puts.push(JSON.parse(init.body));
        return recusa ? Response.json({ code: recusa }, { status: 422 }) : Response.json({ customer_ref, account_ref: 'lab', status: 'linked' });
      }
      emissoes.push(init.method);
      return Response.json({ charge_id: 'chg_documento', order_id: orderId, amount_cents: 3900, currency: 'BRL', account_ref: 'lab', status: 'pending', sequence: 0,
        pix: { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: '2099-01-01T00:00:00Z' } }, { status: 201 });
    },
  });
  t.after(lab.close);
  const comprar = (cpfCnpj, headers) => post(lab.base, '/api/pedidos', { ...buyer, cpfCnpj }, headers);
  const chaves = () => { orderId = randomUUID(); return { 'x-idempotency-key': orderId, 'x-pedido-segredo': randomBytes(32).toString('hex') }; };

  for (recusa of ['provider_rejected', 'invalid_request']) {
    const headers = chaves(), antes = puts.length;
    for (let vez = 0; vez < 2; vez++) {
      const response = await comprar('12.ABC.345/01DE-35', headers), corpo = await response.json();
      assert.equal(response.status, 422, recusa); assert.equal(corpo.error, 'documento_recusado'); assert.ok(corpo.campos.cpfCnpj);
    }
    assert.equal(puts.length, antes + 1, 'a mesma compra não pergunta de novo');
    assert.equal(puts.at(-1).tax_id, '12ABC34501DE35');
    const order = await lab.app.storage.get('orders', orderId);
    assert.deepEqual([order.estado, order.paymentIssue, order.paymentReview, order.chargeAttempted], ['falhou', 'documento_recusado', undefined, undefined]);
  }
  assert.deepEqual(emissoes, []);
  recusa = null;
  const response = await comprar(buyer.cpfCnpj, chaves());
  assert.equal(response.status, 201); assert.equal((await response.json()).pix.copiaECola, '000201PIX');
  assert.equal(emissoes.length, 1);
});

test('vínculo de cliente anterior sem conta comprovada fica em revisão antes de cobrar', async t => {
  const id = randomUUID();
  let puts = 0, charges = 0;
  const lab = await setup({
    env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
    async handle(url, init) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return accountReply();
      if (init.method === 'PUT') {
        puts++;
        return Response.json({ customer_ref: url.split('/').at(-1), account_ref: 'lab', status: 'processing' }, { status: 202 });
      }
      charges++;
      return Response.json({}, { status: 409 });
    },
  });
  t.after(lab.close);
  const headers = { 'x-idempotency-key': id, 'x-pedido-segredo': randomBytes(32).toString('hex') };
  assert.equal((await post(lab.base, '/api/pedidos', buyer, headers)).status, 202);
  const saved = await lab.app.storage.get('orders', id);
  await lab.app.storage.save('orders', { ...saved, customerLinked: true });
  assert.equal((await (await post(lab.base, '/api/pedidos', buyer, headers)).json()).estado, 'em_revisao');
  const reviewed = await lab.app.storage.get('orders', id);
  assert.equal(reviewed.paymentIssue, 'vinculo_cliente_sem_prova');
  assert.equal(reviewed.customerAccountRef, undefined);
  assert.deepEqual(reviewed.paymentAttempt, saved.paymentAttempt);
  assert.equal(puts, 1);
  assert.equal(charges, 0);
});

test('prova com conta divergente e GET com outro ID mantêm a tentativa isolada', async t => {
  const id = randomUUID(), secret = randomBytes(32).toString('hex'), key = `rogplabs-${id}`;
  const charge = { charge_id: 'chg_verified', order_id: id, sequence: 1, status: 'received',
    amount_cents: 3900, currency: 'BRL', account_ref: 'lab' };
  let wrongScope = false, wrongProof = true, submits = 0, proofs = 0, reads = 0;
  const lab = await setup({
    env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
    async handle(url, init) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return wrongScope
        ? Response.json({ product_ref: 'outra-marca', account_ref: 'lab', environment: 'development' }) : accountReply();
      if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: 'lab', status: 'linked' });
      if (url.endsWith('/verify')) {
        proofs++;
        assert.equal(init.headers['idempotency-key'], key);
        assert.equal(JSON.parse(init.body).expected_account_ref, 'lab');
        return Response.json({ ...charge, attempt_verified: true, account_ref: wrongProof ? 'lab-alt' : 'lab' });
      }
      if (init.method === 'POST') {
        submits++;
        throw new Error('resposta perdida');
      }
      reads++;
      return Response.json({ ...charge, charge_id: 'chg_other' });
    },
  });
  t.after(lab.close);
  const headers = { 'x-idempotency-key': id, 'x-pedido-segredo': secret };
  assert.equal((await post(lab.base, '/api/pedidos', buyer, headers)).status, 202);
  wrongScope = true;
  assert.equal((await (await post(lab.base, '/api/pedidos', buyer, headers)).json()).estado, 'em_revisao');
  assert.equal(proofs, 0);
  assert.equal(reads, 0);
  wrongScope = false;
  assert.equal((await (await post(lab.base, '/api/pedidos', buyer, headers)).json()).estado, 'em_revisao');
  assert.equal(reads, 0);
  wrongProof = false;
  assert.equal((await (await post(lab.base, '/api/pedidos', buyer, headers)).json()).estado, 'em_revisao');
  assert.equal(reads, 1);
  assert.equal(submits, 1);
  assert.equal((await lab.app.storage.get('orders', id)).chargeId, undefined);
  assert.deepEqual(await lab.app.storage.all('grants'), []);
});

test('pedido anterior sem vínculo comprovado suspende acesso e nunca adota a configuração atual', async t => {
  const id = randomUUID();
  const identity = { charge_id: 'chg_legacy', order_id: id, amount_cents: 3900, currency: 'BRL' };
  let reads = 0;
  const lab = await setup({
    env: payEnv,
    async handle(url) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      reads++;
      return Response.json({ ...identity, account_ref: 'lab', status: 'received', sequence: 3 });
    },
  });
  t.after(lab.close);
  const grants = createGrants({ store: lab.app.storage, locked: createLocks() });
  await grants.grant(buyer.email, buyer.produto, id);
  await lab.app.storage.create('orders', {
    id, emissor: 'payments', estado: 'pago', valor: 3900, email: buyer.email, produto: buyer.produto, paidAt: new Date().toISOString(),
    chargeId: identity.charge_id, paymentSequence: 1, paymentStatus: 'confirmed',
  });
  assert.equal((await signedEvent(lab, { ...identity, sequence: 2, type: 'charge.disputed' })).status, 204);
  assert.equal((await signedEvent(lab, { ...identity, sequence: 2, type: 'charge.disputed' })).status, 204);
  assert.equal((await signedEvent(lab, { ...identity, sequence: 3, type: 'charge.received' })).status, 503);
  assert.equal(reads, 0);
  const order = await lab.app.storage.get('orders', id);
  assert.equal(order.estado, 'em_revisao');
  assert.equal(order.paymentIdentity, undefined);
  assert.equal(order.chargeId, identity.charge_id);
  assert.equal(await grants.has(buyer.email, buyer.produto), false);
  assert.equal((await signedEvent(lab, { ...identity, sequence: 4, type: 'charge.refunded', refunded_amount_cents: 3900 })).status, 204);
  assert.equal((await lab.app.storage.get('orders', id)).estado, 'estornado');
});

test('conta divergente ou indisponível fecha a compra antes de criar o pedido', async t => {
  for (const mismatch of [{ product_ref: 'outro' }, { environment: 'sandbox' }, { account_ref: 'outra' }, { available: false }, { allowed_methods: [] }]) {
    let writes = 0;
    const profile = { ...(await accountReply().json()), ...mismatch };
    const lab = await setup({
      env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
      async handle(url) {
        if (!url.startsWith(`${payOrigin}/`)) return null;
        if (url.endsWith('/v1/account')) return Response.json(profile);
        writes++;
        return Response.json({}, { status: 422 });
      },
    });
    t.after(lab.close);
    const response = await post(lab.base, '/api/pedidos', buyer, { 'x-idempotency-key': randomUUID() });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, 'pagamento_indisponivel');
    assert.equal((await (await fetch(`${lab.base}/healthz`)).json()).recursos.pagamento, false);
    assert.equal(writes, 0);
    assert.deepEqual(await lab.app.storage.all('orders'), []);
    assert.equal(lab.asaas.charges, 0);
  }
});

test('a loja só aceita o método liberado no Pay e mantém a última resposta em uma queda', async t => {
  let down = false, writes = 0;
  const lab = await setup({
    env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
    async handle(url) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (!url.endsWith('/v1/account')) writes++;
      if (down) throw new Error('sem rede');
      return Response.json({ ...(await accountReply().json()), allowed_methods: ['pix', 'boleto'] });
    },
  });
  t.after(lab.close);
  const health = async () => (await (await fetch(`${lab.base}/healthz`)).json()).recursos;
  assert.deepEqual((await health()).metodos, ['pix']);
  assert.equal((await health()).emissor, 'rogp-pay');
  const card = await post(lab.base, '/api/pedidos', { ...buyer, metodo: 'cartao' }, { 'x-idempotency-key': randomUUID() });
  assert.equal(card.status, 422);
  assert.ok((await card.json()).campos.metodo);
  assert.equal(writes, 0);

  down = true;
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + 90000);
  assert.deepEqual((await health()).metodos, ['pix']);
  Date.now.mock.mockImplementation(() => now + 301000);
  assert.deepEqual((await health()).metodos, []);
});

test('em produção a loja vende só por Pix até o cartão ser ligado de propósito', () => {
  const production = { PUBLIC_ORIGIN: 'https://rogplabs.rogpe.tech' };
  assert.deepEqual(loadConfig(production).payments.methods, ['pix']);
  assert.deepEqual(loadConfig({ ...production, PAYMENTS_METHODS: 'pix, cartao, boleto' }).payments.methods, ['pix', 'cartao']);
  assert.deepEqual(loadConfig({ PUBLIC_ORIGIN: 'https://labs.stage.rogpe.tech' }).payments.methods, ['pix', 'cartao']);
});

test('cartão liberado na conta não aparece nem é aceito quando a loja vende só por Pix', async t => {
  let writes = 0;
  const lab = await setup({
    env: { ...payEnv, PAYMENTS_ENABLED: 'true', PAYMENTS_METHODS: 'pix' },
    async handle(url) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return accountReply();
      writes++;
      return Response.json({}, { status: 422 });
    },
  });
  t.after(lab.close);
  assert.deepEqual((await (await fetch(`${lab.base}/healthz`)).json()).recursos.metodos, ['pix']);
  const card = await post(lab.base, '/api/pedidos', { ...buyer, metodo: 'cartao' }, { 'x-idempotency-key': randomUUID() });
  assert.equal(card.status, 422);
  assert.ok((await card.json()).campos.metodo);
  assert.equal(writes, 0);
  assert.deepEqual(await lab.app.storage.all('orders'), []);
});

// O QR Code do Asaas vale um ano; a cobrança vence no dia seguinte.
test('produção nasce com a venda só para a equipe; homologação, aberta', () => {
  const para = (origin, value) => loadConfig({ PUBLIC_ORIGIN: origin, VENDA_PARA: value }).salesTo;
  const [production, stage] = ['https://rogplabs.rogpe.tech', 'https://labs.stage.rogpe.tech'];
  for (const value of [undefined, '', 'equipe', 'Publico', 'todos']) assert.equal(para(production, value), 'equipe');
  assert.equal(para(production, 'publico'), 'publico');
  assert.equal(para(stage), 'publico'); assert.equal(para(stage, 'equipe'), 'equipe');
});

test('com a venda fechada só o admin compra, e o pedido dele continua se a sessão acabar', async t => {
  const root = await mkdtemp(join(tmpdir(), 'labs-venda-')); t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'server')); await writeFile(join(root, 'package.json'), '{"type":"module"}');
  await writeFile(join(root, 'server', 'entry.mjs'), 'export const handler = (req, res, next, locals) => res.end(JSON.stringify(locals));');
  let writes = 0, slow = true;
  const lab = await setup({
    root, env: { ...payEnv, PAYMENTS_ENABLED: 'true', PAYMENTS_METHODS: 'pix', VENDA_PARA: 'equipe' },
    async handle(url, init) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return accountReply();
      writes++;
      if (init.method === 'PUT') {
        const ref = url.split('/').at(-1);
        return slow ? Response.json({ customer_ref: ref, account_ref: 'lab', status: 'processing' }, { status: 202 }) : Response.json({ customer_ref: ref, account_ref: 'lab', status: 'linked' }, { status: 201 });
      }
      return Response.json({ charge_id: 'chg_equipe', order_id: JSON.parse(init.body).order_id, amount_cents: 3900, currency: 'BRL', account_ref: 'lab', status: 'pending', sequence: 0, pix: { payload: '000201PIX', encoded_image: 'iVBORw==' } }, { status: 201 });
    },
  });
  t.after(lab.close);
  const enter = async email => {
    await post(lab.base, '/api/admin/sessao/link', { email });
    const token = decodeURIComponent(lab.asaas.mails.at(-1).data.link.split('entrar=')[1]);
    return (await post(lab.base, '/api/admin/sessao/entrar', { token })).headers.get('set-cookie').split(';')[0];
  };
  const [chefe, editor] = [await enter('chefe@example.com'), await enter('ed@example.com')];
  const page = async cookie => { const response = await fetch(`${lab.base}/recursos/kit-teste/`, { headers: cookie ? { cookie } : {} }); return { cache: response.headers.get('cache-control'), vary: response.headers.get('vary'), ...await response.json() }; };
  const { recursos } = await (await fetch(`${lab.base}/healthz`)).json();
  assert.deepEqual([recursos.pagamento, recursos.metodos, recursos.vendaPara, recursos.metodosEquipe], [false, [], 'equipe', ['pix']]);
  for (const cookie of [undefined, editor, 'labs_admin=falso', 'labs_acesso=falso']) {
    const closed = await page(cookie);
    assert.deepEqual([closed.metodos, closed.cache, closed.vary], [[], 'private, no-cache', 'Cookie']);
    const refused = await post(lab.base, '/api/pedidos', buyer, { 'x-idempotency-key': randomUUID(), ...(cookie && { cookie }) });
    assert.equal(refused.status, 503); assert.equal((await refused.json()).error, 'pagamento_indisponivel');
  }
  assert.equal(writes, 0); assert.deepEqual(await lab.app.storage.all('orders'), []);

  const open = await page(chefe);
  assert.deepEqual([open.metodos, open.vendaPara, open.cache, open.vary], [['pix'], 'equipe', 'private, no-cache', 'Cookie']);
  const attempt = { 'x-idempotency-key': randomUUID(), 'x-pedido-segredo': randomBytes(32).toString('hex') };
  assert.equal((await post(lab.base, '/api/pedidos', { ...buyer, metodo: 'cartao' }, { ...attempt, cookie: chefe })).status, 422);
  assert.equal((await post(lab.base, '/api/pedidos', buyer, { ...attempt, cookie: chefe })).status, 202);
  slow = false;
  assert.equal((await post(lab.base, '/api/pedidos', buyer, attempt)).status, 201);
  assert.equal((await lab.app.storage.all('orders')).length, 1);
});

test('em produção a compra fica fechada com VENDA_PARA vazio ou desconhecido, inclusive para quem entrou sem papel admin', async t => {
  await Promise.all([undefined, '', 'aberta', 'PUBLICO', 'true'].map(async value => {
    let writes = 0;
    const lab = await setup({
      env: { ...payEnv, PUBLIC_ORIGIN: 'https://rogplabs.rogpe.tech', PAYMENTS_ENABLED: 'true', VENDA_PARA: value,
        ADMIN_EMAILS: 'chefe@example.com:admin,ed@example.com:editor,su@example.com:suporte,le@example.com:leitura' },
      async handle(url) {
        if (!url.startsWith(`${payOrigin}/`)) return null;
        if (url.endsWith('/v1/account')) return accountReply();
        writes++;
        return Response.json({}, { status: 422 });
      },
    });
    t.after(lab.close);
    const session = async email => {
      await post(lab.base, '/api/admin/sessao/link', { email });
      const token = decodeURIComponent(lab.asaas.mails.at(-1).data.link.split('entrar=')[1]);
      return (await post(lab.base, '/api/admin/sessao/entrar', { token })).headers.get('set-cookie').split(';')[0];
    };
    const people = [undefined, await session('ed@example.com'), await session('su@example.com'), await session('le@example.com')];
    // Chave de API sem papel admin também não compra.
    const { chave } = await (await lab.admin('POST', '/chaves', { nome: 'teste', papel: 'editor' })).json();
    assert.ok(chave);
    for (const headers of [...people.map(cookie => cookie ? { cookie } : {}), { authorization: `Bearer ${chave}` }]) {
      const refused = await post(lab.base, '/api/pedidos', buyer, { 'x-idempotency-key': randomUUID(), ...headers });
      assert.equal(refused.status, 503, String(value)); assert.equal((await refused.json()).error, 'pagamento_indisponivel');
    }
    const { recursos } = await (await fetch(`${lab.base}/healthz`)).json();
    assert.deepEqual([recursos.pagamento, recursos.vendaPara, recursos.metodosEquipe], [false, 'equipe', ['pix']]);
    assert.equal(writes, 0); assert.deepEqual(await lab.app.storage.all('orders'), []);
  }));
});

const umAno = () => new Date(Date.now() + 365 * 86400000).toISOString();

async function pixEmitido(t, { semQr = false } = {}) {
  const id = randomUUID(), secret = randomBytes(32).toString('hex');
  const headers = { 'x-idempotency-key': id, 'x-pedido-segredo': secret };
  const charge = { charge_id: 'chg_vencimento', order_id: id, amount_cents: 3900, currency: 'BRL', account_ref: 'lab', status: 'pending', sequence: 0,
    checkout_url: 'https://sandbox.asaas.com/i/chg_vencimento', ...(!semQr && { pix: { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: umAno() } }) };
  let due;
  const lab = await setup({
    env: { ...payEnv, PAYMENTS_ENABLED: 'true' },
    async handle(url, init) {
      if (!url.startsWith(`${payOrigin}/`)) return null;
      if (url.endsWith('/v1/account')) return accountReply();
      if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: 'lab', status: 'linked' }, { status: 201 });
      if (init.method === 'POST') { due = JSON.parse(init.body).due_date; return Response.json(charge, { status: 201 }); }
      return Response.json(charge);
    },
  });
  t.after(lab.close);
  const created = await post(lab.base, '/api/pedidos', buyer, headers);
  assert.equal(created.status, 201);
  const pay = async (sequence = 1) => {
    Object.assign(charge, { status: 'received', sequence, pix: undefined });
    const { pix, account_ref, status, ...fields } = charge;
    return (await signedEvent(lab, { ...fields, type: 'charge.received' })).status;
  };
  return {
    id, lab, charge, pay, due, created: await created.json(),
    show: async () => (await fetch(`${lab.base}/api/pedidos/${id}`, { headers })).json(),
    order: () => lab.app.storage.get('orders', id),
    // Passa o prazo do pedido e libera uma nova consulta ao Pay.
    vencer: async () => lab.app.storage.save('orders', { ...await lab.app.storage.get('orders', id), dueDate: '2026-01-02', checkedAt: undefined }),
    grant: async () => (await createGrants({ store: lab.app.storage, locked: createLocks() }).get(buyer.email))?.produtos?.[buyer.produto],
    deliveries: async () => (await lab.app.storage.all('outbox')).filter(job => job.topic === 'payments.entrega'),
  };
}

test('o comprador recebe o vencimento do pedido, e não a validade do QR Code', async t => {
  const pix = await pixEmitido(t);
  assert.match(pix.due, /^\d{4}-\d{2}-\d{2}$/);
  for (const pedido of [pix.created, await pix.show()]) {
    assert.deepEqual(pedido.pix, { copiaECola: '000201PIX', imagem: 'iVBORw==', vence: pix.due });
    assert.ok(!JSON.stringify(pedido).includes(pix.charge.pix.expires_at));
  }
});

test('Pix pendente sem QR Code: o pedido fica guardado, sem página do Asaas, e o código chega na mesma cobrança', async t => {
  const pix = await pixEmitido(t, { semQr: true });
  assert.deepEqual([pix.created.estado, pix.created.metodo, pix.created.pix, pix.created.invoiceUrl], ['aguardando', 'pix', undefined, undefined]);
  assert.equal((await pix.show()).pix, undefined);
  pix.charge.pix = { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: umAno() };
  await pix.lab.app.storage.save('orders', { ...await pix.order(), checkedAt: undefined });
  const pronto = await pix.show();
  assert.deepEqual([pronto.pedido, pronto.pix.copiaECola, pronto.invoiceUrl], [pix.id, '000201PIX', undefined]);
  assert.equal((await pix.lab.app.storage.all('orders')).length, 1);
});

test('só o cancelamento sem pagamento diz que nada foi cobrado', async t => {
  const consultar = async (pix, mudanca) => {
    Object.assign(pix.charge, { pix: undefined }, mudanca);
    await pix.lab.app.storage.save('orders', { ...await pix.order(), checkedAt: undefined });
    const { estado, semPagamento } = await pix.show(); return [estado, semPagamento];
  };
  const novo = await pixEmitido(t);
  assert.equal(novo.created.semPagamento, undefined);
  assert.deepEqual(await consultar(novo, { status: 'overdue', sequence: 1 }), ['vencido', undefined]);
  assert.deepEqual(await consultar(novo, { status: 'canceled', sequence: 2 }), ['cancelado', true]);
  const pago = await pixEmitido(t);
  await pago.pay();
  assert.deepEqual(await consultar(pago, { status: 'canceled', sequence: 2 }), ['cancelado', undefined]);
  for (const [status, estado] of [['disputed', 'em_revisao'], ['refunded', 'estornado']]) {
    const outro = await pixEmitido(t);
    await outro.pay();
    assert.deepEqual(await consultar(outro, { status, sequence: 2, ...(status === 'refunded' && { refunded_amount_cents: 3900 }) }), [estado, undefined]);
  }
});

test('o pedido guarda a regra de desistência da compra, e a administração vê o último dia depois do pagamento', async t => {
  const pix = await pixEmitido(t);
  const row = async () => (await (await pix.lab.admin('GET', '/pedidos')).json()).pedidos[0];
  assert.deepEqual((await row()).desistencia, { dias: 7, contaDe: 'pagamento' });
  assert.equal((await row()).desistenciaAte, undefined);
  assert.equal(await pix.pay(), 204);
  const { paidAt, desistenciaAte } = await row();
  assert.equal(desistenciaAte, withdrawalDeadline({ paidAt }));
  assert.equal(pix.created.desistenciaAte, undefined);
  assert.equal((await pix.show()).desistenciaAte, desistenciaAte);
  // A entrega do e-mail também grava no pedido: espera ela terminar para não perder a mudança abaixo.
  for (let i = 0; i < 200 && (await pix.order()).mailDelivery !== 'enviado'; i++) await new Promise(r => setTimeout(r, 20));
  // O e-mail da compra traz o último dia e a regra; o link pedido depois, na tela de entrada, não.
  const fim = new Date(`${desistenciaAte}T12:00:00-03:00`).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'long' });
  assert.equal(pix.lab.asaas.mails.at(-1).data.desistencia, `Último dia para desistir: ${fim}. Dá para desistir em até 7 dias depois do pagamento. Devolvemos o valor inteiro.`);
  await pix.lab.app.storage.save('orders', { ...await pix.order(), desistencia: { dias: 30, contaDe: 'inicio', inicio: '2099-01-11' } });
  assert.equal((await row()).desistenciaAte, '2099-02-10');
});

test('Pix pago depois do vencimento libera o acesso uma vez', async t => {
  for (const [caso, avisada] of [['a loja já mostrava o pedido vencido', true], ['a loja ainda não sabia do vencimento', false]]) {
    await t.test(caso, async t => {
      const pix = await pixEmitido(t);
      await pix.vencer();
      if (avisada) {
        pix.charge.status = 'overdue';
        const vencido = await pix.show();
        assert.equal(vencido.estado, 'vencido');
        assert.equal(vencido.pix, undefined);
      }
      assert.equal(await pix.grant(), undefined);
      assert.equal(await pix.pay(), 204);
      const order = await pix.order();
      assert.equal(order.estado, 'pago');
      assert.equal(order.paymentReview, false);
      assert.ok(order.paidAt);
      assert.equal((await pix.grant()).origem, pix.id);
      // O mesmo aviso repetido não libera nem entrega de novo.
      assert.equal(await pix.pay(), 204);
      assert.equal((await pix.grant()).adicionais, undefined);
      assert.equal((await pix.deliveries()).length, 1);
      assert.equal((await pix.show()).estado, 'pago');
    });
  }
});
