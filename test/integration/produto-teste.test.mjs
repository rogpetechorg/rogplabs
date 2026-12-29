// Produto de teste da equipe: mesmo caminho do curso, valor baixo e invisível para o público.
import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { validate } from '../../app/models/product.mjs';
import { setup, post } from '../support.mjs';

const { produtos: [seed] } = JSON.parse(await readFile(new URL('../../db/seeds/produto-teste.json', import.meta.url), 'utf8'));
const origin = 'http://127.0.0.1:3100', signing = 'p'.repeat(40);
const account = { product_ref: 'labs', environment: 'development', account_ref: 'lab' };
const buyer = { produto: seed.id, nome: 'Pessoa da Equipe', email: 'equipe@example.com', cpfCnpj: '529.982.247-25', metodo: 'pix', aceite: true };
const attempt = () => ({ 'x-idempotency-key': randomUUID(), 'x-pedido-segredo': randomBytes(32).toString('hex') });

// A venda está aberta ao público de propósito: o produto de teste continua só da equipe.
async function loja(t, env = {}) {
  const root = await mkdtemp(join(tmpdir(), 'labs-teste-')); t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'server')); await writeFile(join(root, 'package.json'), '{"type":"module"}');
  await writeFile(join(root, 'server', 'entry.mjs'), 'export const handler = (req, res, next, locals) => res.end(JSON.stringify(locals));');
  const charges = new Map(), bodies = [], keys = [], refuse = [];
  const lab = await setup({
    root,
    env: {
      PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: origin, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: signing, VENDA_PARA: 'publico', ACCESS_MAIL_REFUND_TEMPLATE_ID: '9',
      PAYMENTS_EXPECTED_PRODUCT_REF: 'labs', PAYMENTS_EXPECTED_ENVIRONMENT: 'development', PAYMENTS_EXPECTED_ACCOUNT_REF: 'lab', ...env,
    },
    async handle(url, init) {
      if (!url.startsWith(`${origin}/`)) return null;
      if (url.endsWith('/v1/account')) return Response.json({ ...account, available: true, allowed_methods: ['pix'] });
      if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: 'lab', status: 'linked' }, { status: 201 });
      if (init.method === 'POST') {
        const body = JSON.parse(init.body); bodies.push(body); keys.push(init.headers['idempotency-key']);
        const reply = refuse.shift();
        if (reply === 'perdida') throw new Error('resposta perdida');
        if (reply) return Response.json({ code: reply, request_id: 'req_fixture', retryable: false }, { status: reply === 'test_amount_too_high' ? 422 : 409 });
        charges.set(body.order_id, { charge_id: `chg_${charges.size + 1}`, order_id: body.order_id, amount_cents: body.amount_cents, currency: 'BRL', account_ref: 'lab', status: 'pending', sequence: 0, ...(body.test && { test: true }),
          pix: { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: '2030-01-01T00:00:00Z' } });
        return Response.json(charges.get(body.order_id), { status: 201 });
      }
      if (url.endsWith('/verify')) return Response.json({ code: 'not_found' }, { status: 404 });
      return Response.json(charges.get(url.split('/').at(-1)));
    },
  });
  t.after(lab.close);
  assert.equal((await lab.admin('POST', '/produtos/importar', { produtos: [seed] })).status, 200);
  assert.equal((await lab.admin('POST', `/produtos/${seed.id}/publicar`)).status, 200);
  const enter = async email => {
    await post(lab.base, '/api/admin/sessao/link', { email });
    const token = decodeURIComponent(lab.asaas.mails.at(-1).data.link.split('entrar=')[1]);
    return (await post(lab.base, '/api/admin/sessao/entrar', { token })).headers.get('set-cookie').split(';')[0];
  };
  const pay = async (id, status, sequence, extra = {}) => {
    Object.assign(charges.get(id), { status, sequence, ...extra });
    const { pix, account_ref, status: _, ...fields } = charges.get(id);
    const raw = JSON.stringify({ ...fields, type: `charge.${status}`, version: 1, event_id: randomUUID(), occurred_at: new Date().toISOString() });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = `v1=${createHmac('sha256', signing).update(`${timestamp}.`).update(raw).digest('hex')}`;
    return (await fetch(`${lab.base}/webhooks/payments`, { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'x-payments-timestamp': timestamp, 'x-payments-signature': signature } })).status;
  };
  const orders = () => lab.app.storage.all('orders');
  const locals = async cookie => (await fetch(`${lab.base}/recursos/`, { headers: cookie ? { cookie } : {} })).json();
  return { ...lab, charges, bodies, keys, refuse, enter, pay, orders, locals };
}

test('preço: o produto de teste custa de R$ 5,00 a R$ 10,00, e o mínimo da loja vale para todos', () => {
  const price = (preco, teste) => validate({ ...seed, preco, teste }).errors?.preco;
  for (const preco of [500, 1000]) assert.equal(price(preco, true), undefined, String(preco));
  for (const preco of [-1, 0, 100, 499, 1001, 9990, 500.5, '500']) assert.ok(price(preco, true), String(preco));
  for (const preco of [1, 100, 499]) for (const teste of [false, undefined]) assert.ok(price(preco, teste), String(preco));
  assert.equal(price(9990, false), undefined);
  assert.equal(seed.preco, 500);
  assert.ok(validate({ ...seed, teste: 'sim' }).errors.teste);
});

test('fora da equipe o produto de teste não existe: catálogo, API, página, pedido e mapa do site', async t => {
  const lab = await loja(t);
  const [chefe, editor] = [await lab.enter('chefe@example.com'), await lab.enter('ed@example.com')];
  for (const cookie of [undefined, editor, 'labs_admin=falso']) {
    const seen = await lab.locals(cookie);
    assert.deepEqual(seen.testes, []);
    assert.equal(JSON.stringify(seen).includes(seed.id), false);
    const refused = await post(lab.base, '/api/pedidos', buyer, { ...attempt(), ...(cookie && { cookie }) });
    assert.deepEqual([refused.status, await refused.json()], [404, { error: 'produto_indisponivel' }]);
  }
  assert.equal(lab.charges.size, 0); assert.deepEqual(await lab.orders(), []);
  const team = await lab.locals(chefe);
  assert.deepEqual(team.testes.map(item => [item.id, item.preco, item.teste]), [[seed.id, seed.preco, true]]);
  // A lista da loja e o mapa do site usam `catalogo`, que não traz o teste nem para a equipe.
  assert.equal(team.catalogo.some(item => item.id === seed.id), false);
  assert.equal(JSON.stringify(await (await fetch(`${lab.base}/api/produtos`, { headers: { cookie: chefe } })).json()).includes(seed.id), false);
  assert.equal((await fetch(`${lab.base}/api/produtos/${seed.id}`)).status, 404);
});

test('a equipe compra pelo rogpay: QR Code, aviso, acesso, e-mail e reembolso, sem entrar nas métricas', async t => {
  const lab = await loja(t);
  const cookie = await lab.enter('chefe@example.com'), headers = attempt(), id = headers['x-idempotency-key'];
  const created = await post(lab.base, '/api/pedidos', buyer, { ...headers, cookie: `${cookie}; rogplabs_versao=1; rogplabs_medida=1` });
  assert.equal(created.status, 201);
  const order = await created.json();
  assert.deepEqual([order.valor, order.pix.copiaECola, lab.charges.get(id).amount_cents], [seed.preco, '000201PIX', seed.preco]);
  assert.deepEqual(Object.keys(lab.bodies[0]).sort(), ['amount_cents', 'currency', 'customer_ref', 'due_date', 'expected_account_ref', 'method', 'order_id', 'test']);
  assert.equal(lab.bodies[0].test, true);
  assert.equal(await lab.pay(id, 'received', 1), 204);
  const paid = await fetch(`${lab.base}/api/pedidos/${id}`, { headers });
  assert.equal((await paid.json()).estado, 'pago');
  const session = { cookie: paid.headers.get('set-cookie').split(';')[0] };
  const mine = async () => (await (await fetch(`${lab.base}/api/acesso/eu`, { headers: session })).json()).produtos;
  assert.match((await mine())[0].conteudo.prompts[0].texto, /Acesso de teste liberado/);
  await lab.app.retry();
  const mails = () => lab.asaas.mails.filter(mail => mail.subscriber_email === buyer.email);
  assert.deepEqual(mails().map(mail => [mail.template_id, mail.data.titulo]), [[7, seed.titulo]]);
  const [saved] = await lab.orders();
  assert.deepEqual([saved.teste, saved.versaoPagina], [true, undefined]);

  assert.equal(await lab.pay(id, 'refunded', 2, { refunded_amount_cents: seed.preco }), 204);
  await lab.app.retry();
  assert.deepEqual(await mine(), []);
  assert.deepEqual(mails().map(mail => mail.template_id), [7, 9]);
  assert.deepEqual(await lab.app.storage.all('events'), []);
});

test('cliente comum nunca paga o valor de teste por um curso, trocando o produto, o preço ou o pedido', async t => {
  const lab = await loja(t);
  const cookie = await lab.enter('chefe@example.com');
  // Preço e marca de teste enviados pelo navegador não valem nada.
  const direct = attempt();
  const tampered = await (await post(lab.base, '/api/pedidos', { ...buyer, produto: 'kit-teste', preco: 1, valor: 1, teste: true }, direct)).json();
  assert.deepEqual([tampered.valor, lab.charges.get(direct['x-idempotency-key']).amount_cents], [3900, 3900]);
  assert.equal('test' in lab.bodies[0], false); // nos outros produtos o campo nem existe
  // Pedido de teste reaproveitado com outro produto, e pedido de curso reaproveitado com o de teste.
  const team = attempt();
  assert.equal((await post(lab.base, '/api/pedidos', buyer, { ...team, cookie })).status, 201);
  for (const [headers, produto] of [[team, 'kit-teste'], [direct, seed.id]]) for (const extra of [{}, { cookie }]) {
    assert.equal((await post(lab.base, '/api/pedidos', { ...buyer, produto }, { ...headers, ...extra })).status, 409);
  }
  assert.equal(lab.charges.size, 2);
  // Pago o teste, só o teste abre.
  const id = team['x-idempotency-key'];
  assert.equal(await lab.pay(id, 'received', 1), 204);
  const session = (await fetch(`${lab.base}/api/pedidos/${id}`, { headers: team })).headers.get('set-cookie').split(';')[0];
  assert.deepEqual((await (await fetch(`${lab.base}/api/acesso/eu`, { headers: { cookie: session } })).json()).produtos.map(item => item.id), [seed.id]);
  assert.equal((await fetch(`${lab.base}/api/acesso/arquivos/kit-teste/skill.zip`, { headers: { cookie: session } })).status, 403);
  // O id de teste não vira produto de verdade, nem o curso vira teste para baixar o preço.
  const change = async (id, body) => { const response = await lab.admin('PUT', `/produtos/${id}`, body); return [response.status, Object.keys((await response.json()).campos ?? {})]; };
  assert.deepEqual(await change(seed.id, { ...seed, teste: false, preco: 9990 }), [422, ['teste']]);
  const kit = { id: 'kit-teste', tipo: 'kit', titulo: 'Kit de teste', resumo: 'Resumo do kit de teste', conteudo: { prompts: [{ titulo: 'P1', texto: 'texto' }] } };
  assert.deepEqual(await change('kit-teste', { ...kit, preco: 500, teste: true }), [422, ['teste']]);
  assert.deepEqual(await change('kit-teste', { ...kit, preco: 100 }), [422, ['preco']]);
});

test('janela fechada, cheia ou valor recusado: o pedido termina sem cobrança e o próximo segue', async t => {
  const lab = await loja(t);
  const cookie = await lab.enter('chefe@example.com');
  for (const code of ['test_window_closed', 'test_window_full', 'test_amount_too_high']) {
    lab.refuse.push(code);
    const headers = attempt();
    const refused = await (await post(lab.base, '/api/pedidos', buyer, { ...headers, cookie })).json();
    assert.deepEqual([refused.estado, refused.semCobranca, refused.testeFechado, refused.repetir], ['vencido', true, true, undefined], code);
    const seen = await (await fetch(`${lab.base}/api/pedidos/${headers['x-idempotency-key']}`, { headers })).json();
    assert.deepEqual([seen.estado, seen.testeFechado], ['vencido', true]);
    // Repetir o pedido encerrado não chama o rogpay de novo.
    const sent = lab.bodies.length;
    await post(lab.base, '/api/pedidos', buyer, { ...headers, cookie });
    assert.equal(lab.bodies.length, sent);
  }
  assert.equal(lab.charges.size, 0);
  assert.equal((await post(lab.base, '/api/pedidos', buyer, { ...attempt(), cookie })).status, 201);
  // Fora do produto de teste, o mesmo código não encerra nada: vai para revisão, como toda recusa desconhecida.
  lab.refuse.push('test_window_closed');
  const course = await (await post(lab.base, '/api/pedidos', { ...buyer, produto: 'kit-teste' }, attempt())).json();
  assert.deepEqual([course.estado, course.testeFechado], ['em_revisao', undefined]);
});

test('a repetição da compra de teste leva a mesma chave e o mesmo corpo, com a marca', async t => {
  const lab = await loja(t);
  const headers = { ...attempt(), cookie: await lab.enter('chefe@example.com') };
  lab.refuse.push('perdida');
  for (let i = 0; i < 4 && lab.charges.size === 0; i++) await post(lab.base, '/api/pedidos', buyer, headers);
  assert.equal(lab.bodies.length, 2);
  assert.deepEqual(lab.bodies[0], lab.bodies[1]); assert.equal(lab.bodies[1].test, true);
  assert.equal(lab.keys[0], lab.keys[1]);
});

test('sem o rogpay ligado, o produto de teste não vende por outro caminho', async t => {
  const lab = await loja(t, { PAYMENTS_ENABLED: 'false' });
  const refused = await post(lab.base, '/api/pedidos', buyer, { ...attempt(), cookie: await lab.enter('chefe@example.com') });
  assert.equal(refused.status, 503); assert.equal(lab.asaas.charges, 0); assert.deepEqual(await lab.orders(), []);
});

test('evento da página de teste enviado pelo navegador não é gravado', async t => {
  const lab = await loja(t);
  const { VERSION } = await import('../../public/measurement-contract.js');
  const send = (path, offer) => post(lab.base, '/api/events', { id: randomUUID(), sessionId: randomUUID(), name: 'checkout_started', consentVersion: VERSION, path, properties: { form: 'checkout', offer } });
  assert.equal((await send(`/recursos/${seed.id}/`, seed.id)).status, 202);
  assert.equal((await lab.app.storage.all('events')).length, 0);
  assert.equal((await send('/recursos/kit-teste/', 'kit-teste')).status, 202);
  assert.equal((await lab.app.storage.all('events')).length, 1);
});
