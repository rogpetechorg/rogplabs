import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { createApp } from '../../config/application.mjs';
import { keyFor } from '../../lib/tokens.mjs';
import { post, setup, ADMIN_TOKEN } from '../support.mjs';
import fixture from './payments-pilot-fixture.mjs';

const exec = promisify(execFile);
const work = await mkdtemp(join(tmpdir(), 'labs-payments-lab-'));
const source = process.env.LAB_PAYMENTS_SOURCE;
const pg = process.env.LAB_POSTGRES_BIN;
const ruby = process.env.LAB_RUBY_BIN;
const timeoutId = randomUUID();
const randomSecret = () => randomBytes(32).toString('hex');
const secrets = { asaas: randomSecret(), alt: randomSecret(), asaasNext: randomSecret(),
  labs: randomSecret(), labsNext: randomSecret(), another: randomSecret() };
const log = [];
let pgRunning = false, rails, runner, lab, app, base;

async function port() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port: value } = server.address();
  await new Promise(resolve => server.close(resolve));
  return value;
}

async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  await new Promise(resolve => { child.once('exit', resolve); child.kill(); });
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check) {
  for (let tries = 0; tries < 100; tries++) {
    const result = await check();
    if (result) return result;
    await pause(40);
  }
  assert.fail('Condição do laboratório não ocorreu');
}

function credentials(token, extra = {}) { return { authorization: `Bearer ${token}`, ...extra }; }
function signed(raw, secret = secrets.labs, timestamp = String(Math.floor(Date.now() / 1000))) {
  return {
    'content-type': 'application/json', 'x-payments-timestamp': timestamp,
    'x-payments-signature': `v1=${createHmac('sha256', secret).update(`${timestamp}.`).update(raw).digest('hex')}`,
  };
}
function casePassed(n, summary) { process.stdout.write(`LAB-${n} ${summary}\n`); }

try {
  assert.ok(source && pg && ruby, 'Defina LAB_PAYMENTS_SOURCE, LAB_POSTGRES_BIN e LAB_RUBY_BIN');
  const railsDir = join(work, 'payments');
  await mkdir(railsDir);
  const files = ['app', 'bin', 'config', 'config.ru', 'db', 'lib', 'Gemfile', 'Gemfile.lock', 'Rakefile'];
  const ref = process.env.LAB_PAYMENTS_REVISION || 'HEAD';
  const revision = (await exec('git', ['-C', source, 'rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`])).stdout.trim();
  const archive = join(work, 'payments.tar');
  await exec('git', ['-C', source, 'archive', '--format=tar', `--output=${archive}`, revision, '--', ...files]);
  await exec('tar', ['-xf', archive, '-C', railsDir]);
  const hash = createHash('sha256');
  async function fingerprint(path) {
    for (const file of (await readdir(path, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const child = join(path, file.name);
      if (file.isDirectory()) await fingerprint(child);
      else hash.update(child.slice(railsDir.length)).update(await readFile(child));
    }
  }
  await fingerprint(railsDir);
  const paymentsDigest = hash.digest('hex');
  const pgPort = await port(), railsPort = await port();
  const pgDir = join(work, 'pg');
  const env = {
    PATH: `${ruby}:${pg}:/usr/bin:/bin`,
    RAILS_ENV: 'development', LANG: 'C.UTF-8',
    PAYMENTS_DATABASE_URL: `postgresql://127.0.0.1:${pgPort}/payments_pilot`,
    PAYMENTS_TEST_DATABASE_URL: `postgresql://127.0.0.1:${pgPort}/payments_pilot_test`,
    PAYMENTS_SECRET_LAB_ASAAS: secrets.asaas, PAYMENTS_SECRET_LAB_ASAAS_ALT: secrets.alt,
    PAYMENTS_SECRET_LAB_ASAAS_NEXT: secrets.asaasNext, PAYMENTS_SECRET_LAB_LABS_NEXT: secrets.labsNext,
    PAYMENTS_ENABLE_ASAAS_SANDBOX: '0', PAYMENTS_ENABLE_ASAAS_PRODUCTION: '0', PAYMENTS_ENABLE_REVERSAL_EXECUTION: '0',
    PAYMENTS_SECRET_LAB_LABS: secrets.labs, PAYMENTS_SECRET_LAB_ANOTHER: secrets.another,
    PAYMENTS_KEY_CUSTOMER_DIGEST: randomSecret(), PAYMENTS_REQUEST_LOGS: '1',
    PAYMENTS_OIDC_ISSUER: 'https://identity.example.test', PAYMENTS_OIDC_AUDIENCE: 'payments-pilot',
    PAYMENTS_OIDC_JWKS_FILE: join(work, 'jwks.json'),
    LAB_TIMEOUT_ORDER: timeoutId,
  };
  await exec(join(pg, 'initdb'), ['-D', pgDir, '-A', 'trust', '--no-locale', '--encoding=UTF8'], { env });
  await exec(join(pg, 'pg_ctl'), ['-D', pgDir, '-l', join(work, 'pg.log'), '-o', `-h 127.0.0.1 -p ${pgPort} -k ${work}`, '-w', 'start'], { env });
  pgRunning = true;
  const railsArgs = ['exec', 'ruby', 'bin/rails'];
  const options = { cwd: railsDir, env };
  await exec(join(ruby, 'bundle'), [...railsArgs, 'db:prepare'], options);
  await mkdir(join(railsDir, 'config', 'initializers'), { recursive: true });
  await writeFile(join(railsDir, 'config', 'initializers', 'lab_timeout.rb'), `
Rails.application.config.to_prepare do
  Providers::Simulator.prepend(Module.new do
    def create_payment(charge)
      payment = super
      raise Providers::Error if charge.order_id == ENV.fetch("LAB_TIMEOUT_ORDER")
      payment
    end
  end)
end
`);
  const railsUrl = `http://127.0.0.1:${railsPort}`;
  rails = spawn(join(ruby, 'bundle'), [...railsArgs, 'server', '-b', '127.0.0.1', '-p', String(railsPort)], options);
  for (const stream of [rails.stdout, rails.stderr]) stream.on('data', chunk => log.push(String(chunk)));
  await until(() => fetch(`${railsUrl}/up`).then(r => r.ok).catch(() => false));
  const fixturePath = join(railsDir, 'lab-fixture.rb');
  await writeFile(fixturePath, fixture);
  await exec(join(ruby, 'ruby'), ['-wc', fixturePath], options);
  runner = spawn(join(ruby, 'bundle'), [...railsArgs, 'runner', fixturePath], options);
  runner.stderr.on('data', chunk => log.push(String(chunk)));
  const lines = createInterface({ input: runner.stdout })[Symbol.asyncIterator]();
  async function readFixture() {
    for (;;) {
      const { value, done } = await lines.next();
      assert.ok(!done, 'Rails fixture terminou');
      if (!value.startsWith('LAB ')) { log.push(value); continue; }
      const result = JSON.parse(value.slice(4));
      assert.ok(!result.fixture_error, 'Operação da fixture Rails falhou');
      return result;
    }
  }
  const tokens = await readFixture();
  async function fixtureCall(op, params = {}) {
    runner.stdin.write(`${JSON.stringify({ op, ...params })}\n`);
    return readFixture();
  }

  let loseReply = '', switchBeforeIssue = '', wrongRead = '', blindProof = '';
  let switchReply, customerRaceOrder, switchCustomerRef, customerRaceReply;
  const customerRaceWrites = [];
  const submissions = [], proofCalls = [];
  lab = await setup({
    env: { PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: railsUrl, PAYMENTS_TOKEN: tokens.labs, PAYMENTS_WEBHOOK_SECRET: secrets.labs,
      PAYMENTS_EXPECTED_PRODUCT_REF: 'labs', PAYMENTS_EXPECTED_ENVIRONMENT: 'development', PAYMENTS_EXPECTED_ACCOUNT_REF: 'lab' },
    async handle(url, init) {
      if (!url.startsWith(`${railsUrl}/`)) return null;
      const path = new URL(url).pathname;
      if (path.endsWith('/verify')) {
        const payload = JSON.parse(init.body);
        proofCalls.push({ id: payload.order_id, key: init.headers['idempotency-key'], body: init.body });
        if (payload.order_id === blindProof) return new Response(null, { status: 404 });
      }
      if (init.method === 'PUT' && switchCustomerRef && path.endsWith(`/v1/customers/${switchCustomerRef}`)) {
        customerRaceWrites.push(JSON.parse(init.body).expected_account_ref);
        await fixtureCall('bind', { alternate: true });
        const response = await fetch(url, init);
        customerRaceReply = { status: response.status, code: (await response.clone().json()).code };
        return response;
      }
      if (init.method === 'POST' && path === '/v1/charges') {
        const data = JSON.parse(init.body);
        submissions.push({ id: data.order_id, key: init.headers['idempotency-key'], body: init.body });
        if (data.order_id === switchBeforeIssue) await fixtureCall('bind', { alternate: true });
        const response = await fetch(url, init);
        if (data.order_id === switchBeforeIssue) switchReply = response.status;
        if (data.order_id === loseReply) throw new Error('Resposta descartada pelo teste');
        return response;
      }
      const response = await fetch(url, init);
      if (customerRaceOrder && path === '/v1/account') {
        const saved = await app.storage.get('orders', customerRaceOrder);
        assert.equal(saved.paymentIdentity.accountRef, 'lab');
        switchCustomerRef = saved.customerRef;
      }
      if (wrongRead && path === `/v1/charges/${wrongRead}` && response.ok) {
        return Response.json({ ...await response.json(), account_ref: 'lab-alt' });
      }
      return response;
    },
  });
  ({ app, base } = lab);
  const product = await app.products.get('kit-teste');
  await app.products.save({ ...product, preco: 9900 });
  const buyer = { produto: 'kit-teste', nome: 'Comprador Fictício', email: 'piloto@example.test', cpfCnpj: '529.982.247-25', metodo: 'pix', aceite: true };
  const key = (id = randomUUID()) => ({ id, secret: randomSecret() });
  const place = (order, extra = {}) => post(base, '/api/pedidos', { ...buyer, ...extra }, { 'x-idempotency-key': order.id, 'x-pedido-segredo': order.secret });
  const get = order => fetch(`${base}/api/pedidos/${order.id}`, { headers: { 'x-pedido-segredo': order.secret } });
  const orderState = async order => (await (await get(order)).json()).estado;
  const grants = async (email = buyer.email) => (await app.storage.all('grants')).find(g => g.email === email)?.produtos || {};
  const persisted = order => fixtureCall('inspect', { id: order.id });
  const webhook = (payload, secret, timestamp) => {
    const raw = JSON.stringify(payload);
    return fetch(`${base}/webhooks/payments`, { method: 'POST', headers: signed(raw, secret, timestamp), body: raw });
  };
  const relay = (order, sequence, target = `${base}/webhooks/payments`) => fixtureCall('deliver', { id: order.id, sequence, target });
  const effects = async order => ({
    mail: (await app.storage.all('outbox')).filter(j => j.topic === 'payments.entrega' && j.ref === order.id).length,
    conversion: (await app.storage.all('events')).filter(e => e.id === keyFor('payment_confirmed', order.id)).length,
  });
  async function transition(order, status, eventType = status, attrs = {}, expected = 'processed') {
    const info = await persisted(order);
    await fixtureCall('transition', { id: order.id, status, attrs });
    const event = randomUUID();
    const reply = await post(railsUrl, `/webhooks/asaas/${info.account}`, {
      id: event, event: `PAYMENT_${eventType}`, payment: { id: info.provider_id, externalReference: info.reference, value: 99 },
    }, { 'asaas-access-token': info.account === 'lab-alt' ? secrets.alt : secrets.asaas });
    assert.equal(reply.status, 204);
    assert.equal((await fixtureCall('incoming', { event })).state, expected);
    return persisted(order);
  }
  async function restart(enabled, overrides = {}) {
    await new Promise(resolve => app.server.close(resolve));
    app = await createApp({ root: lab.dir, dataDir: join(lab.dir, 'data'), config: { ...lab.config, PAYMENTS_ENABLED: String(enabled), ...overrides }, request: lab.request });
    await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${app.server.address().port}`;
  }

  const pix = key();
  const pixReply = await place(pix, { valor: 1, account: 'other' });
  assert.equal(pixReply.status, 201);
  const pixReceipt = await pixReply.json();
  assert.equal(pixReceipt.valor, 9900);
  assert.match(pixReceipt.pix.copiaECola, /^SIMULADOR-/);
  assert.equal((await persisted(pix)).account, 'lab');
  assert.equal((await persisted(pix)).provider_rows, 1);
  assert.equal(await orderState(pix), 'aguardando');
  assert.deepEqual(await grants(), {});
  casePassed('01', 'Pix pendente, 9900 centavos do catálogo e uma cobrança na conta autorizada');

  const card = key();
  const cardReply = await place(card, { metodo: 'cartao', email: 'card@example.test' });
  assert.equal(cardReply.status, 201);
  const cardReceipt = await cardReply.json();
  assert.match(cardReceipt.invoiceUrl, /^https:\/\/checkout.example.test\//);
  assert.equal(cardReceipt.pix, undefined);
  assert.equal(await orderState(card), 'aguardando');
  assert.deepEqual(await grants('card@example.test'), {});
  await transition(card, 'CONFIRMED');
  assert.equal((await relay(card, 1)).state, 'delivered');
  assert.equal((await grants('card@example.test'))['kit-teste'].origem, card.id);
  casePassed('02', 'Cartão hospedado, acesso liberado pela confirmação assinada');

  const race = key();
  const raceCustomer = await fetch(`${railsUrl}/v1/customers/race-customer`, {
    method: 'PUT', headers: credentials(tokens.labs, { 'content-type': 'application/json' }), body: JSON.stringify({ name: 'Pagador concorrente' }),
  });
  assert.equal(raceCustomer.status, 201);
  const raceBody = {
    order_id: race.id, amount_cents: 9900, method: 'pix', customer_ref: 'race-customer', currency: 'BRL',
    due_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  };
  const send = body => post(railsUrl, '/v1/charges', body, credentials(tokens.labs, { 'idempotency-key': `rogplabs-${body.order_id}` }));
  const parallelReplies = await Promise.all(Array.from({ length: 20 }, () => send(raceBody)));
  assert.ok(parallelReplies.every(r => [200, 201, 202].includes(r.status)));
  const ids = await Promise.all(parallelReplies.map(async r => (await r.json()).charge_id));
  assert.equal(new Set(ids).size, 1);
  assert.equal((await send({ ...raceBody, amount_cents: 9901 })).status, 409);
  const raceInfo = await persisted(race);
  assert.equal(raceInfo.attempts, 1);
  assert.equal(raceInfo.provider_rows, 1);

  const parallel = key(timeoutId);
  loseReply = parallel.id;
  const uncertain = await place(parallel, { email: 'timeout@example.test' });
  assert.equal(uncertain.status, 202);
  assert.equal((await uncertain.json()).estado, 'em_revisao');
  const attempt = await persisted(parallel);
  assert.equal(attempt.status, 'reconciliation_required');
  assert.equal((await fixtureCall('reconcile', { id: parallel.id })).charge_id, attempt.charge);
  assert.equal(await orderState(parallel), 'aguardando');
  assert.equal((await (await place(parallel, { email: 'timeout@example.test' })).json()).segredo, parallel.secret);
  const parallelData = await persisted(parallel);
  assert.equal(parallelData.attempts, 1);
  assert.equal(parallelData.provider_rows, 1);
  casePassed('03', '20 POSTs Rails, conflito 409, timeout pós-efeito e recuperação do mesmo ID');

  const confirmed = await transition(pix, 'CONFIRMED');
  const original = confirmed.deliveries[0].body;
  const create = app.storage.save.bind(app.storage);
  let failGrant = true;
  app.storage.save = async (kind, record) => {
    if (kind === 'grants' && failGrant) { failGrant = false; throw new Error('Falha simulada antes da concessão'); }
    return create(kind, record);
  };
  assert.equal((await relay(pix, 1)).state, 'pending');
  assert.equal((await app.storage.get('orders', pix.id)).paymentEffect, 'conceder');
  await restart(true, { PAYMENTS_TOKEN: tokens.another });
  assert.equal((await app.storage.get('orders', pix.id)).estado, 'em_revisao');
  assert.deepEqual(await grants(), {});
  await restart(true);
  const received = await transition(pix, 'RECEIVED', 'RECEIVED', { creditDate: '2026-12-23', netValue: 98 });
  const [, duplicate, paidReply] = await Promise.all([relay(pix, 1), webhook(original), get(pix)]);
  assert.equal(duplicate.status, 204);
  const session = paidReply.headers.get('set-cookie').split(';')[0];
  assert.equal((await paidReply.json()).estado, 'pago');
  assert.deepEqual(await effects(pix), { mail: 1, conversion: 1 });
  assert.equal((await grants())['kit-teste'].origem, pix.id);
  assert.equal((await grants())['kit-teste'].adicionais, undefined);
  assert.equal(received.deliveries.length, 1);
  assert.equal(received.ledger.receipt, 1);
  await until(() => lab.asaas.mails.filter(m => m.subscriber_email === buyer.email).length === 1);
  // Um evento adiantado precisa esperar a leitura alcançar sua sequência.
  const cardConfirmed = (await persisted(card)).deliveries[0].body;
  const secondNotification = { ...cardConfirmed, event_id: randomUUID(), sequence: 2, type: 'charge.received' };
  const [accepted] = await Promise.all([webhook(secondNotification), get(card)]);
  assert.equal(accepted.status, 503);
  assert.deepEqual(await effects(card), { mail: 1, conversion: 1 });
  casePassed('04', 'Falha após gravar evento, restart, GET e webhook paralelo; uma concessão, intenção e conversão');

  const late = key();
  assert.equal((await place(late, { email: 'atraso@example.test' })).status, 201);
  await transition(late, 'OVERDUE');
  assert.equal(await orderState(late), 'vencido');
  const later = await transition(late, 'RECEIVED');
  const lateDelivery = later.deliveries[0].body;
  assert.equal((await webhook({ ...lateDelivery, amount_cents: 1 })).status, 422);
  assert.equal((await webhook({ ...lateDelivery, charge_id: 'chg_wrong' })).status, 422);
  assert.equal((await webhook({ ...lateDelivery, order_id: card.id })).status, 422);
  assert.ok((await app.storage.all('audit')).some(a => a.alvo === late.id && a.acao === 'payments.divergencia'));
  assert.deepEqual(await grants('atraso@example.test'), {});
  assert.equal((await relay(late, 1)).state, 'delivered');
  assert.equal((await webhook(lateDelivery)).status, 204);
  assert.deepEqual(await effects(late), { mail: 1, conversion: 1 });
  assert.equal(await orderState(late), 'pago');
  casePassed('05', 'Vencimento, recebimento tardio, auditoria de divergências e replay sem regressão');

  const readRails = token => fetch(`${railsUrl}/v1/charges/${pix.id}`, { headers: token ? credentials(token) : {} });
  assert.equal((await readRails()).status, 401);
  assert.equal((await readRails(tokens.revoked)).status, 401);
  assert.equal((await readRails(tokens.another)).status, 404);
  const linkedOther = await fetch(`${railsUrl}/v1/customers/other-customer`, {
    method: 'PUT', headers: credentials(tokens.another, { 'content-type': 'application/json' }), body: JSON.stringify({ name: 'Outro produto' }),
  });
  assert.equal(linkedOther.status, 201);
  const other = await post(railsUrl, '/v1/charges', { ...raceBody, order_id: pix.id, customer_ref: 'other-customer' },
    credentials(tokens.another, { 'idempotency-key': `another-${pix.id}` }));
  assert.equal(other.status, 201);
  assert.notEqual((await other.json()).charge_id, confirmed.charge);
  assert.equal((await webhook(original, secrets.another)).status, 401);
  assert.equal((await webhook(original, secrets.labs, String(Math.floor(Date.now() / 1000) - 301))).status, 401);
  assert.equal((await get({ ...pix, secret: 'wrong' })).status, 404);
  assert.equal((await place({ ...pix, secret: randomSecret() })).status, 409);
  assert.equal((await post(railsUrl, '/webhooks/asaas/outra-conta', {}, { 'asaas-access-token': secrets.asaas })).status, 401);
  const otherCharge = await fixtureCall('inspect', { id: pix.id, product: 'another' });
  await fixtureCall('private_destination', { product: 'another' });
  await fixtureCall('transition', { id: pix.id, product: 'another', status: 'CONFIRMED' });
  await fixtureCall('reconcile', { id: pix.id, product: 'another' });
  assert.equal((await fixtureCall('deliver', { id: pix.id, product: 'another', sequence: 1 })).issue, 'destination_invalid');
  assert.equal(otherCharge.account, 'lab');
  casePassed('06', 'Token ausente ou revogado, marca isolada, destino privado, assinatura, janela e posse');

  const free = await post(base, '/api/pedidos', { produto: 'aula-livre', email: 'free@example.test', aceite: true });
  assert.equal(free.status, 202);
  const unidentified = await transition(parallel, 'RECEIVED', 'PARTIALLY_REFUNDED', { refunds: [{ status: 'DONE', value: 40 }] });
  assert.equal(unidentified.deliveries.length, 0);
  const ambiguousRefund = await fetch(`${railsUrl}/v1/charges/${parallel.id}`, { headers: credentials(tokens.labs) });
  assert.equal((await ambiguousRefund.json()).review_required, true);
  await pause(5100);
  assert.equal(await orderState(parallel), 'em_revisao');
  assert.deepEqual(await grants('timeout@example.test'), {});
  assert.deepEqual(await effects(parallel), { mail: 0, conversion: 0 });
  const firstRefund = { id: 'refund-first', status: 'DONE', value: 20 };
  const secondRefund = { id: 'refund-second', status: 'DONE', value: 29 };
  const finalRefund = { id: 'refund-final', status: 'DONE', value: 50 };
  const partial = await transition(pix, 'RECEIVED', 'PARTIALLY_REFUNDED', { refunds: [firstRefund, { status: 'PENDING', value: 50 }] });
  assert.equal(partial.deliveries[1].body.refunded_amount_cents, 2000);
  assert.equal((await relay(pix, 2)).state, 'delivered');
  const secondPartial = await transition(pix, 'RECEIVED', 'PARTIALLY_REFUNDED', { refunds: [firstRefund, secondRefund, firstRefund] });
  assert.equal(secondPartial.deliveries[2].body.refunded_amount_cents, 4900);
  assert.equal((await relay(pix, 3)).state, 'delivered');
  assert.equal((await webhook(partial.deliveries[1].body)).status, 204);
  assert.equal((await app.storage.get('orders', pix.id)).refundedCents, 4900);
  assert.equal((await grants())['kit-teste'].origem, pix.id);
  const accessFile = () => fetch(`${base}/api/acesso/arquivos/kit-teste/skill.zip`, { headers: { cookie: session } });
  const changeDispute = (wireStatus, id, status) => transition(pix, wireStatus, wireStatus, {
    chargeback: { id, status, payment: confirmed.provider_id },
  });
  assert.equal((await changeDispute('CHARGEBACK_REQUESTED', 'dispute-won', 'REQUESTED')).sequence, 4);
  assert.equal((await relay(pix, 4)).state, 'delivered');
  assert.equal((await accessFile()).status, 403);
  assert.equal((await changeDispute('CHARGEBACK_DISPUTE', 'dispute-won', 'IN_DISPUTE')).sequence, 4);
  assert.equal((await changeDispute('AWAITING_CHARGEBACK_REVERSAL', 'dispute-won', 'REVERSED')).sequence, 4);
  assert.equal((await webhook(original)).status, 204);
  assert.equal((await accessFile()).status, 403);
  const uncertainDispute = await transition(pix, 'CONFIRMED', 'CONFIRMED', { chargeback: null });
  assert.equal(uncertainDispute.status, 'disputed');
  const currentDispute = await fetch(`${railsUrl}/v1/charges/${pix.id}`, { headers: credentials(tokens.labs) });
  assert.equal((await currentDispute.json()).review_required, true);
  const resolution = { ...original, event_id: randomUUID(), sequence: 5 };
  assert.equal((await webhook(resolution)).status, 503);
  assert.equal((await accessFile()).status, 403);

  const won = await changeDispute('RECEIVED', 'dispute-won', 'REVERSED');
  assert.equal(won.status, 'received');
  assert.equal(won.deliveries[4].body.refunded_amount_cents, 4900);
  assert.equal((await relay(pix, 5)).state, 'delivered');
  assert.equal((await accessFile()).status, 200);
  assert.equal((await webhook(won.deliveries[3].body)).status, 204);
  assert.equal((await accessFile()).status, 200);
  assert.deepEqual(await effects(pix), { mail: 1, conversion: 1 });
  assert.equal((await changeDispute('CHARGEBACK_REQUESTED', 'dispute-lost', 'REQUESTED')).sequence, 6);
  assert.equal((await relay(pix, 6)).state, 'delivered');
  assert.equal((await changeDispute('CHARGEBACK_DISPUTE', 'dispute-lost', 'DISPUTE_LOST')).status, 'disputed');
  assert.equal((await accessFile()).status, 403);
  const refunded = await transition(pix, 'REFUNDED', 'REFUNDED', { refunds: [firstRefund, secondRefund, finalRefund] });
  assert.equal(refunded.ledger.refund, 3);
  assert.equal(refunded.deliveries[6].body.refunded_amount_cents, 9900);
  assert.equal((await relay(pix, 7)).state, 'delivered');
  assert.equal(await orderState(pix), 'estornado');
  assert.equal((await webhook(won.deliveries[4].body)).status, 204);
  assert.equal((await accessFile()).status, 403);
  assert.equal((await grants('card@example.test'))['kit-teste'].origem, card.id);
  assert.equal((await grants('free@example.test'))['aula-livre'].origem, 'gratuito');
  casePassed('07', 'Parciais distintos 2000 e 2900, suspensão nas três fases, vitória conciliada, derrota e integral 9900 terminal');

  const failed = key();
  assert.equal((await place(failed, { email: 'outage@example.test' })).status, 201);
  await transition(failed, 'RECEIVED');
  const offline = createHttpServer((req, res) => {
    req.resume();
    res.writeHead(503, { connection: 'close' });
    res.end();
  });
  await new Promise(resolve => offline.listen(0, '127.0.0.1', resolve));
  try {
    const target = `http://127.0.0.1:${offline.address().port}/webhooks/payments`;
    for (let i = 1; i <= 7; i++) {
      const attempt = await relay(failed, 1, target);
      assert.equal(attempt.attempts, i);
      assert.equal(attempt.state, i === 7 ? 'failed' : 'pending');
    }
  } finally { await new Promise(resolve => offline.close(resolve)); }
  const failure = (await persisted(failed)).deliveries[0];
  const replay = await post(railsUrl, `/admin/v1/deliveries/${failure.body.event_id}/replay`, { reason: 'destino restabelecido no laboratório' }, credentials(tokens.oidc, { 'idempotency-key': randomUUID() }));
  assert.equal(replay.status, 202);
  const [delivered, detected] = await Promise.all([relay(failed, 1), orderState(failed)]);
  assert.equal(delivered.state, 'delivered');
  assert.equal(detected, 'pago');
  assert.deepEqual(await effects(failed), { mail: 1, conversion: 1 });
  assert.equal((await fixtureCall('inspect')).replays, 1);
  await until(() => lab.asaas.mails.filter(m => m.subscriber_email === 'outage@example.test').length === 1);
  casePassed('08', 'Sete tentativas, falha auditada, reenvio administrativo e GET com um efeito');

  const payBeforeRollback = key(), legacyOld = key();
  assert.equal((await place(payBeforeRollback, { email: 'rollback@example.test' })).status, 201);
  // Simula um pedido histórico: ordem e segredo continuam válidos sem o campo emissor.
  await restart(false);
  const oldReply = await (await place(legacyOld, { email: 'legado@example.test' })).json();
  const old = await app.storage.get('orders', legacyOld.id);
  delete old.emissor;
  await app.storage.save('orders', old);
  await restart(true);
  assert.equal(await orderState({ ...legacyOld, secret: oldReply.segredo }), 'aguardando');
  await restart(false);
  const next = key();
  assert.equal((await place(next, { email: 'novo-legado@example.test' })).status, 201);
  assert.equal((await app.storage.get('orders', next.id)).emissor, 'asaas');
  assert.equal((await app.storage.get('orders', payBeforeRollback.id)).emissor, 'payments');
  await transition(payBeforeRollback, 'RECEIVED');
  const legacyEvent = order => post(base, '/webhooks/asaas', {
    id: randomUUID(), event: 'PAYMENT_RECEIVED', payment: { id: 'pay_1', status: 'RECEIVED', externalReference: order.id },
  }, { 'asaas-access-token': lab.config.ASAAS_WEBHOOK_TOKEN });
  assert.equal((await legacyEvent(payBeforeRollback)).status, 200);
  assert.deepEqual(await grants('rollback@example.test'), {});
  assert.equal((await relay(payBeforeRollback, 1)).state, 'delivered');
  assert.equal((await webhook({ ...original, order_id: legacyOld.id })).status, 422);
  assert.equal((await legacyEvent(legacyOld)).status, 200);
  assert.equal((await grants('legado@example.test'))['kit-teste'].origem, legacyOld.id);
  casePassed('09', 'Desativação sem migrar pedidos antigos, callbacks tardios seguem o emissor');

  const before = await fixtureCall('inspect');
  const freeEvents = (await app.storage.all('events')).length;
  assert.equal((await post(base, '/api/pedidos', { produto: 'aula-livre', email: buyer.email, aceite: true })).status, 202);
  assert.equal((await app.storage.all('events')).length, freeEvents);
  assert.deepEqual(await fixtureCall('inspect'), before);
  assert.equal((await grants())['aula-livre'].origem, 'gratuito');
  const exports = await Promise.all(['/api/admin/pedidos', '/api/admin/auditoria'].map(async path => {
    const response = await fetch(base + path, { headers: credentials(ADMIN_TOKEN) });
    assert.equal(response.status, 200);
    return response.text();
  }));
  const summary = await fetch(`${railsUrl}/admin/v1/charges?order_id=${pix.id}`, { headers: credentials(tokens.oidc) });
  assert.equal(summary.status, 200);
  const inspected = [log.join('\n'), ...exports, await summary.text(), JSON.stringify(await app.storage.all('events'))].join('\n');
  for (const marker of [buyer.cpfCnpj, buyer.cpfCnpj.replace(/\D/g, ''), pix.secret, tokens.labs, secrets.labs, pixReceipt.invoiceUrl, pixReceipt.pix.copiaECola]) {
    assert.ok(!inspected.includes(marker), 'Dado sensível presente em evidência de operação');
  }
  casePassed('10', 'Gratuito fora do Payments e saídas operacionais sem documento, posse, credencial ou instruções Pix');
  await restart(true);
  const oldAccount = key(), swapped = key();
  assert.equal((await place(oldAccount, { email: 'old-account@example.test' })).status, 201);
  const oldCharge = await persisted(oldAccount);
  const oldUncertain = key();
  loseReply = oldUncertain.id;
  assert.equal((await place(oldUncertain, { email: 'old-uncertain@example.test' })).status, 202);
  assert.equal((await app.storage.get('orders', oldUncertain.id)).chargeId, undefined);

  const raceLink = key();
  customerRaceOrder = raceLink.id;
  const beforeLink = await fixtureCall('customers');
  const beforeCharge = await fixtureCall('inspect');
  assert.equal((await place(raceLink, { email: 'put-race@example.test', expected_account_ref: 'lab-alt' })).status, 202);
  customerRaceOrder = undefined;
  assert.deepEqual(customerRaceReply, { status: 409, code: 'account_mismatch' });
  assert.equal(await orderState(raceLink), 'em_revisao');
  await fixtureCall('bind', { alternate: false });
  assert.equal((await (await place(raceLink, { email: 'put-race@example.test' })).json()).estado, 'em_revisao');
  assert.deepEqual(customerRaceWrites, ['lab']);
  assert.deepEqual(await fixtureCall('customers'), beforeLink);
  assert.deepEqual(await fixtureCall('inspect'), beforeCharge);
  assert.equal(submissions.some(entry => entry.id === raceLink.id), false);
  assert.deepEqual(await grants('put-race@example.test'), {});
  casePassed('CONTA-PUT', 'Troca no PUT retorna 409; sem cadastro local ou no simulador, POST ou concessão mesmo após restaurar o vínculo');

  switchBeforeIssue = swapped.id;
  const beforeSwap = await fixtureCall('inspect');
  assert.equal((await place(swapped, { email: 'swapped@example.test', expected_account_ref: 'lab-alt' })).status, 202);
  assert.equal(switchReply, 409);
  assert.equal(JSON.parse(submissions.find(entry => entry.id === swapped.id).body).expected_account_ref, 'lab');
  assert.deepEqual(await fixtureCall('inspect'), beforeSwap);
  assert.equal(await orderState(swapped), 'em_revisao');
  assert.deepEqual(await grants('swapped@example.test'), {});
  const wrongPreflight = key();
  assert.equal((await place(wrongPreflight, { email: 'preflight@example.test' })).status, 202);
  assert.equal(await orderState(wrongPreflight), 'em_revisao');
  assert.equal(submissions.some(entry => entry.id === wrongPreflight.id), false);

  const stillOld = await transition(oldAccount, 'RECEIVED');
  await restart(true, { PAYMENTS_TOKEN: tokens.another });
  assert.equal((await webhook(stillOld.deliveries[0].body)).status, 503);
  assert.deepEqual(await grants('old-account@example.test'), {});
  const staleToken = tokens.labs;
  const nextToken = await fixtureCall('rotate_token');
  const readOldCharge = token => fetch(`${railsUrl}/v1/charges/${oldAccount.id}`, { headers: credentials(token) });
  assert.equal((await readOldCharge(staleToken)).status, 200);
  assert.equal((await readOldCharge(nextToken)).status, 200);
  await restart(true, { PAYMENTS_TOKEN: nextToken, PAYMENTS_WEBHOOK_SECRET: secrets.labsNext, PAYMENTS_EXPECTED_ACCOUNT_REF: 'lab-alt' });
  await fixtureCall('revoke_token');
  assert.equal((await readOldCharge(staleToken)).status, 401);
  assert.equal((await readOldCharge(nextToken)).status, 200);
  assert.equal((await webhook(stillOld.deliveries[0].body)).status, 401);
  await fixtureCall('rotate_signing');
  assert.equal((await relay(oldAccount, 1)).state, 'delivered');
  assert.equal((await persisted(oldAccount)).charge, oldCharge.charge);
  assert.equal((await persisted(oldAccount)).account, 'lab');
  assert.equal((await grants('old-account@example.test'))['kit-teste'].origem, oldAccount.id);
  assert.equal((await webhook(stillOld.deliveries[0].body, secrets.labsNext)).status, 204);
  assert.deepEqual(await effects(oldAccount), { mail: 1, conversion: 1 });
  await transition(oldUncertain, 'RECEIVED');
  assert.equal((await relay(oldUncertain, 1)).state, 'delivered');
  assert.equal((await persisted(oldUncertain)).account, 'lab');
  assert.equal((await grants('old-uncertain@example.test'))['kit-teste'].origem, oldUncertain.id);
  assert.equal(submissions.filter(entry => entry.id === oldUncertain.id).length, 1);
  const oldAttempt = submissions.find(entry => entry.id === oldUncertain.id);
  assert.ok(proofCalls.some(entry => JSON.stringify(entry) === JSON.stringify(oldAttempt)));

  await fixtureCall('bind', { alternate: false });
  await restart(true, { PAYMENTS_TOKEN: nextToken, PAYMENTS_WEBHOOK_SECRET: secrets.labsNext });
  const uncertainAccount = key();
  loseReply = uncertainAccount.id;
  assert.equal((await place(uncertainAccount, { email: 'wrong-get@example.test' })).status, 202);
  const wrongEvent = (await transition(uncertainAccount, 'RECEIVED')).deliveries[0].body;
  blindProof = uncertainAccount.id;
  assert.equal((await webhook(wrongEvent, secrets.labsNext)).status, 503);
  assert.equal((await app.storage.get('orders', uncertainAccount.id)).chargeId, undefined);
  assert.deepEqual(await grants('wrong-get@example.test'), {});
  blindProof = '';
  wrongRead = uncertainAccount.id;
  assert.equal(await orderState(uncertainAccount), 'em_revisao');
  assert.equal((await webhook(wrongEvent, secrets.labsNext)).status, 422);
  assert.deepEqual(await grants('wrong-get@example.test'), {});
  assert.equal((await app.storage.get('orders', uncertainAccount.id)).chargeId, undefined);
  assert.equal(submissions.filter(entry => entry.id === uncertainAccount.id).length, 1);
  const attemptBody = submissions.find(entry => entry.id === uncertainAccount.id);
  assert.ok(proofCalls.some(entry => JSON.stringify(entry) === JSON.stringify(attemptBody)));
  wrongRead = '';
  assert.equal((await relay(uncertainAccount, 1)).state, 'delivered');
  assert.equal((await grants('wrong-get@example.test'))['kit-teste'].origem, uncertainAccount.id);
  assert.deepEqual(await effects(uncertainAccount), { mail: 1, conversion: 1 });
  const providerNotice = token => post(railsUrl, '/webhooks/asaas/lab', {
    id: randomUUID(), event: 'PAYMENT_RECEIVED',
    payment: { id: oldCharge.provider_id, externalReference: oldCharge.reference, value: 99 },
  }, { 'asaas-access-token': token });
  await fixtureCall('rotate_inbound', { overlap: true });
  assert.equal((await providerNotice(secrets.asaas)).status, 204);
  assert.equal((await providerNotice(secrets.asaasNext)).status, 204);
  await fixtureCall('rotate_inbound', { overlap: false });
  assert.equal((await providerNotice(secrets.asaas)).status, 401);
  assert.equal((await providerNotice(secrets.asaasNext)).status, 204);
  casePassed('CONTA', 'Troca no POST, preflight, prova original e GET divergente bloqueados; rotações e pedido antigo preservados');

  process.stdout.write(`Payments revisão ${revision}, SHA-256 ${paymentsDigest}\nContagens Rails labs ${JSON.stringify(before)}\n`);
} catch (error) {
  const redactedLog = log.join('\n').replace(/[a-f0-9]{64}/g, '[omitido]');
  process.stderr.write(redactedLog);
  throw error;
} finally {
  if (app?.server.listening) await new Promise(resolve => app.server.close(resolve));
  if (lab) await lab.close();
  await stop(runner);
  await stop(rails);
  if (pgRunning) await exec(join(pg, 'pg_ctl'), ['-D', join(work, 'pg'), '-m', 'fast', '-w', 'stop']);
  await rm(work, { recursive: true, force: true });
}
