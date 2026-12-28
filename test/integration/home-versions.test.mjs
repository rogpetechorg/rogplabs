// Duas versões da página inicial: distribuição, cookie, robôs, conferência, contagem por versão, escolha manual e permissões.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { setup, post, ORIGIN, ADMIN_TOKEN } from '../support.mjs';
import { VERSION } from '../../public/measurement-contract.js';

const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36';
const buyer = { produto: 'kit-teste', nome: 'Ana Teste', email: 'ana@example.com', cpfCnpj: '529.982.247-25', metodo: 'pix', aceite: true };
let people = 0;

// Site com páginas falsas: a versão 1 em /index.html e a 2 em /inicio/2/index.html.
async function site(t, { second = true, env } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'labs-versoes-'));
  await writeFile(join(root, '404.html'), '404');
  await writeFile(join(root, 'index.html'), '<html data-v="1">primeira</html>');
  if (second) { await mkdir(join(root, 'inicio', '2'), { recursive: true }); await writeFile(join(root, 'inicio', '2', 'index.html'), '<html data-v="2">segunda</html>'); }
  const lab = await setup({ root, env });
  t.after(async () => { await lab.close(); await rm(root, { recursive: true, force: true }); });
  const get = (path = '/', headers = {}) => fetch(lab.base + path, { headers: { 'user-agent': CHROME, ...headers }, redirect: 'manual' });
  const summary = async () => (await lab.admin('GET', '/versoes')).json();
  const line = async version => (await summary()).versoes.find(item => item.versao === version);
  const use = usar => lab.admin('PUT', '/versoes', { usar });
  return { ...lab, get, summary, line, use, browser: options => browser(lab.base, options) };
}

// Navegador de teste: guarda cookies e envia o que public/analytics.js e o formulário enviam.
function browser(base, { cookies = {} } = {}) {
  const jar = new Map(Object.entries(cookies));
  const send = async (path, init = {}) => {
    const response = await fetch(base + path, { redirect: 'manual', ...init, headers: { 'user-agent': CHROME, ...(jar.size ? { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') } : {}), ...init.headers } });
    for (const line of response.headers.getSetCookie()) { const [pair] = line.split(';'); const at = pair.indexOf('='); jar.set(pair.slice(0, at), pair.slice(at + 1)); }
    return response;
  };
  const write = (path, body, headers = {}) => send(path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, referer: `${ORIGIN}/`, ...headers }, body: JSON.stringify(body) });
  const landing = (version, id = randomUUID()) => ({ id, sessionId: randomUUID(), name: 'landing_view', path: '/', consentVersion: VERSION, properties: { version } });
  const api = {
    jar, send, write, landing,
    async open(path = '/') { const response = await send(path); return (await response.text()).match(/data-v="(\d)"/)?.[1]; },
    accept: (version, id) => write('/api/events', landing(version, id)),
    join: (extra = {}, headers) => { people++; return write('/api/fila', { nome: `Pessoa ${people}`, email: `v${people}@example.com`, consentimentoEmail: true, interesses: [], ...extra }, headers); },
  };
  return api;
}

test('divide meio a meio, lembra a escolha e serve a versão 2 em / sem redirecionar', async t => {
  const lab = await site(t);
  const seen = { 1: 0, 2: 0 };
  for (let i = 0; i < 400; i++) {
    const response = await lab.get(), html = await response.text(), version = html.match(/data-v="(\d)"/)[1];
    assert.equal(response.status, 200); seen[version]++;
    if (i) continue;
    const [cookie, ...others] = response.headers.getSetCookie();
    assert.equal(others.length, 0);
    assert.equal(cookie, `rogplabs_versao=${version}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000; Secure`);
    assert.equal(response.headers.get('cache-control'), 'private, no-cache');
    for (const name of ['Cookie', 'User-Agent', 'Accept-Encoding']) assert.ok(response.headers.get('vary').includes(name));
  }
  assert.ok(seen[1] > 140 && seen[2] > 140, JSON.stringify(seen));
  for (const version of ['1', '2']) for (let i = 0; i < 5; i++) {
    const response = await lab.get('/?utm_source=google', { cookie: `rogplabs_versao=${version}` });
    assert.match(await response.text(), new RegExp(`data-v="${version}"`)); assert.equal(response.headers.get('set-cookie'), null);
  }
  const forged = await lab.get('/', { cookie: 'rogplabs_versao=9' });
  assert.match(forged.headers.get('set-cookie'), /^rogplabs_versao=[12];/);
});

test('origem http não marca o cookie como Secure', async t => {
  const lab = await site(t, { env: { PUBLIC_ORIGIN: 'http://127.0.0.1:9' } });
  assert.doesNotMatch((await lab.get()).headers.get('set-cookie'), /Secure/);
});

test('robô recebe a mesma página que as pessoas, sem cookie, e não conta', async t => {
  const lab = await site(t);
  const robot = { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' };
  const visits = async times => {
    const seen = { 1: 0, 2: 0 };
    for (let i = 0; i < times; i++) {
      const response = await lab.get('/', { ...robot, cookie: 'rogplabs_versao=2' });
      seen[(await response.text()).match(/data-v="(\d)"/)[1]]++;
      assert.equal(response.headers.get('set-cookie'), null);
      assert.equal(response.headers.get('cache-control'), 'private, no-cache'); assert.match(response.headers.get('vary'), /Cookie/);
    }
    return seen;
  };
  await lab.use('1'); assert.deepEqual(await visits(5), { 1: 5, 2: 0 });
  await lab.use('2'); assert.deepEqual(await visits(5), { 1: 0, 2: 5 });
  await lab.use('ambas');
  const both = await visits(200); assert.ok(both[1] > 60 && both[2] > 60, JSON.stringify(both));
  const visitor = lab.browser({ cookies: { rogplabs_versao: '1' } });
  assert.equal((await visitor.write('/api/events', visitor.landing('1'), robot)).status, 202);
  assert.equal((await lab.line('1')).visitas, 0);
});

test('endereço da versão 2 volta para / e não entra nas páginas conhecidas', async t => {
  const lab = await site(t);
  for (const path of ['/inicio/2', '/inicio/2/', '/inicio/2/index.html', '/inicio//2/', '/inicio/%32/']) {
    const response = await lab.get(path); assert.equal(response.status, 302, path); assert.equal(response.headers.get('location'), '/');
  }
  assert.equal((await lab.get('/inicio/2/?utm_source=google')).headers.get('location'), '/?utm_source=google');
  const visitor = lab.browser(); const event = { ...visitor.landing('2'), path: '/inicio/2/' };
  await visitor.write('/api/events', event);
  assert.equal((await lab.app.storage.get('events', event.id)).path, '/404.html');
});

test('conferência mostra a versão pedida sem cookie e não conta visita nem conversão', async t => {
  const lab = await site(t);
  for (const version of ['1', '2']) {
    const response = await lab.get(`/?versao=${version}`);
    assert.match(await response.text(), new RegExp(`data-v="${version}"`));
    assert.equal(response.headers.get('set-cookie'), null); assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.equal(response.headers.get('cache-control'), 'private, no-cache');
  }
  // Quem confere já tinha sido contado como visitante da versão 2 em outro momento.
  const owner = lab.browser({ cookies: { rogplabs_versao: '2' } });
  await owner.accept('2'); assert.equal((await lab.line('2')).visitas, 1);
  // A marca vai no formulário (aba de conferência) ou no endereço de onde ele foi enviado.
  assert.equal((await owner.join({ atribuicao: { conferencia: '1' } })).status, 201);
  assert.equal((await owner.join({}, { referer: `${ORIGIN}/?versao=2` })).status, 201);
  const fresh = lab.browser({ cookies: { rogplabs_versao: '2' } });
  await fresh.write('/api/events', fresh.landing('2'), { referer: `${ORIGIN}/?versao=2` });
  const order = await owner.write('/api/pedidos', { ...buyer, atribuicao: { conferencia: '1' } }, { 'x-idempotency-key': randomUUID() });
  assert.equal(order.status, 201);
  assert.deepEqual(await lab.line('2'), { versao: '2', visitas: 1, inscricoes: 0, taxa: 0, confirmadas: 0, vendas: 0 });
  for (const entry of await lab.app.storage.all('waitlist')) { assert.equal(entry.versaoPagina, undefined); assert.equal(entry.atribuicao.conferencia, undefined); }
});

test('sem a versão 2 no build todos recebem a 1, nada conta e escolher a 2 é recusado', async t => {
  const lab = await site(t, { second: false });
  for (const cookie of ['', 'rogplabs_versao=2']) for (let i = 0; i < 10; i++) {
    const response = await lab.get('/', cookie ? { cookie } : {}); assert.match(await response.text(), /data-v="1"/); assert.equal(response.headers.get('set-cookie'), null);
  }
  assert.match(await (await lab.get('/?versao=2')).text(), /data-v="1"/);
  const visitor = lab.browser({ cookies: { rogplabs_versao: '1' } }); await visitor.accept('1');
  assert.equal((await lab.line('1')).visitas, 0);
  for (const choice of ['2', 'ambas']) { const refused = await lab.use(choice); assert.equal(refused.status, 409); assert.equal((await refused.json()).error, 'versao_indisponivel'); }
  const { noAr, disponiveis } = await lab.summary(); assert.equal(noAr, '1'); assert.deepEqual(disponiveis, ['1']);
});

test('uma visita por navegador: repetir evento, recarregar ou voltar não conta de novo', async t => {
  const lab = await site(t);
  const visitor = lab.browser(); const version = await visitor.open();
  const id = randomUUID(); const counted = await visitor.accept(version, id);
  assert.deepEqual(counted.headers.getSetCookie(), [`rogplabs_versao=${version}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000; Secure`, `rogplabs_medida=${version}; Path=/; SameSite=Lax; Max-Age=2592000; Secure`]);
  for (let i = 0; i < 3; i++) { assert.equal(await visitor.open(), version); await visitor.accept(version); }
  // Resposta perdida: o navegador repete o mesmo evento sem ter recebido o cookie.
  const lost = lab.browser({ cookies: { rogplabs_versao: version } });
  await Promise.all([1, 2, 3, 4].map(() => lost.accept(version, id)));
  assert.equal((await lab.line(version)).visitas, 1);
  // Versão que não é a do cookie, evento sem versão e outra página não contam.
  const other = version === '1' ? '2' : '1';
  await lab.browser({ cookies: { rogplabs_versao: version } }).accept(other);
  await lab.browser().accept(version); await lab.browser({ cookies: { rogplabs_versao: version } }).accept('3');
  const elsewhere = lab.browser({ cookies: { rogplabs_versao: version } }); await elsewhere.write('/api/events', { ...elsewhere.landing(version), name: 'page_view' });
  assert.equal((await lab.line(version)).visitas, 1); assert.equal((await lab.line(other)).visitas, 0);
});

test('recusa de medição: quem não aceitou não entra nem nas visitas nem nas inscrições', async t => {
  const lab = await site(t);
  const refused = lab.browser(); await refused.open();
  assert.deepEqual([...refused.jar.keys()], ['rogplabs_versao']);
  assert.equal((await refused.join()).status, 201);
  const accepted = lab.browser(); const version = await accepted.open(); await accepted.accept(version); assert.equal((await accepted.join()).status, 201);
  // Aceitou e depois recusou: public/analytics.js pausa a marca. A inscrição sai sem versão.
  const revoked = lab.browser({ cookies: { rogplabs_versao: version } }); await revoked.accept(version);
  revoked.jar.set('rogplabs_medida', `${version}-pausada`); await revoked.join();
  assert.deepEqual(await lab.line(version), { versao: version, visitas: 2, inscricoes: 1, taxa: 0.5, confirmadas: 0, vendas: 0 });
  // Aceitar de novo retoma a marca sem contar outra visita.
  await revoked.accept(version); assert.equal(revoked.jar.get('rogplabs_medida'), version);
  assert.equal((await lab.line(version)).visitas, 2);
  const events = (await lab.app.storage.all('events')).filter(event => event.name === 'form_submit_success');
  assert.deepEqual(events.map(event => event.properties.version).sort(), [version, undefined, undefined]);
});

test('visitas simultâneas não se perdem e trocar a escolha no meio não apaga a contagem', async t => {
  const lab = await site(t);
  const visitors = Array.from({ length: 100 }, (_, i) => ['1', '2'][i % 2]);
  await Promise.all([...visitors.map(version => lab.browser({ cookies: { rogplabs_versao: version } }).accept(version)), lab.use('ambas'), lab.use('ambas')]);
  assert.equal((await lab.line('1')).visitas, 50); assert.equal((await lab.line('2')).visitas, 50);
});

test('inscrição, confirmação e venda contam uma vez, na versão vista, mesmo com repetição', async t => {
  const lab = await site(t);
  const visitor = lab.browser({ cookies: { rogplabs_versao: '2' } }); await visitor.accept('2');
  const email = 'unica@example.com';
  await Promise.all([visitor.join({ email }), visitor.join({ email }), visitor.join({ email })]);
  const [entry] = await lab.app.storage.all('waitlist'); assert.equal(entry.versaoPagina, '2');
  for (let i = 0; i < 2; i++) assert.equal((await lab.admin('POST', `/fila/${entry.id}/confirmar`)).status, 200);
  const id = randomUUID();
  assert.equal((await visitor.write('/api/pedidos', buyer, { 'x-idempotency-key': id })).status, 201);
  assert.equal((await lab.line('2')).vendas, 0);
  const hook = (event, status) => post(lab.base, '/webhooks/asaas', { id: event, event: status, payment: { id: 'pay_1', status, externalReference: id } }, { 'asaas-access-token': lab.config.ASAAS_WEBHOOK_TOKEN });
  await Promise.all([hook('evt_1', 'RECEIVED'), hook('evt_1', 'RECEIVED'), hook('evt_2', 'CONFIRMED')]);
  assert.deepEqual(await lab.line('2'), { versao: '2', visitas: 1, inscricoes: 1, taxa: 1, confirmadas: 1, vendas: 1 });
  assert.equal((await lab.line('1')).inscricoes, 0);
  const events = await lab.app.storage.all('events');
  for (const name of ['form_submit_success', 'doi_confirmed', 'payment_confirmed']) assert.deepEqual(events.filter(event => event.name === name).map(event => event.properties.version), ['2'], name);
  // Estorno integral deixa de ser venda.
  await hook('evt_3', 'REFUNDED'); assert.equal((await lab.line('2')).vendas, 0);
});

test('escolha manual vale na hora, para a contagem das duas e volta a dividir', async t => {
  const lab = await site(t);
  const counted = lab.browser({ cookies: { rogplabs_versao: '1' } }); await counted.accept('1');
  assert.equal((await (await lab.use('2')).json()).noAr, '2');
  for (let i = 0; i < 10; i++) { const response = await lab.get('/', { cookie: 'rogplabs_versao=1' }); assert.match(await response.text(), /data-v="2"/); assert.equal(response.headers.get('set-cookie'), null); }
  const second = lab.browser({ cookies: { rogplabs_versao: '2' } }); await second.accept('2'); await second.join(); await counted.join();
  const paused = await lab.summary();
  assert.deepEqual(paused.versoes.map(item => [item.visitas, item.inscricoes]), [[1, 0], [0, 0]]); assert.match(paused.situacao, /contagem está parada/);
  await lab.use('1'); assert.match(await (await lab.get('/', { cookie: 'rogplabs_versao=2' })).text(), /data-v="1"/);
  await lab.use('ambas'); assert.equal(await counted.open(), '1'); await counted.join();
  assert.equal((await lab.line('1')).inscricoes, 1);
  for (const usar of ['3', '', null, 2, ['1']]) assert.equal((await lab.use(usar)).status, 422);
  const log = (await lab.app.storage.all('audit')).filter(item => item.acao === 'versoes.usar').sort((a, b) => a.em.localeCompare(b.em));
  assert.deepEqual(log.map(item => [item.detalhe.antes, item.alvo]), [['ambas', '2'], ['2', '1'], ['1', 'ambas']]); assert.equal(log[0].quem, 'token:ADMIN_TOKEN');
});

test('permissões: todos os papéis veem, só admin e editor escolhem, sem credencial nada', async t => {
  const lab = await site(t);
  const call = (method, key, body) => fetch(`${lab.base}/api/admin/versoes`, { method, headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  assert.equal((await call('GET')).status, 401); assert.equal((await call('PUT', '', { usar: '2' })).status, 401);
  for (const [papel, status] of [['leitura', 403], ['suporte', 403], ['editor', 200], ['admin', 200]]) {
    const { chave } = await (await lab.admin('POST', '/chaves', { nome: `chave ${papel}`, papel })).json();
    assert.equal((await call('GET', chave)).status, 200, papel); assert.equal((await call('PUT', chave, { usar: '1' })).status, status, papel);
  }
});

test('linha de comando mostra o quadro e troca a versão', async t => {
  const lab = await site(t);
  const labs = (...args) => promisify(execFile)(process.execPath, ['bin/labs.mjs', 'versoes', ...args], { env: { ...process.env, LABS_URL: lab.base, LABS_TOKEN: ADMIN_TOKEN } });
  const shown = (await labs()).stdout; assert.match(shown, /visitas/); assert.match(shown, /Ainda não dá para saber/);
  assert.match((await labs('usar', '2')).stdout, /Todo mundo vê a versão 2/); assert.equal((await lab.summary()).usar, '2');
  await assert.rejects(labs('usar', '3')); assert.equal((await lab.summary()).usar, '2');
});
