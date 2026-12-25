// Fila do lançamento: cadastro sem duplicar, posição real, indicação após confirmação dupla,
// consentimentos, saída do WhatsApp e outbox que não deixa falha externa quebrar o cadastro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { setup, post, ORIGIN } from '../support.mjs';
import { toE164, validateSignup, rank, isOptOut, confirmationCode } from '../../app/models/waitlist.mjs';
import { isolatedNewsletter, stageNewsletter } from '../../app/services/newsletter.mjs';
import { loadConfig } from '../../config/environment.mjs';

const interests = [{ id: 'kits', rotulo: 'Kits' }];

function listmonkMock() {
  const state = { down: false, subscribers: new Map(), optins: 0, optinRequests: 0, createRequests: 0, next: 1 };
  const list = { ...stageNewsletter, type: 'public', optin: 'double', status: 'active' };
  const handle = async (url, init = {}) => {
    if (!url.startsWith('https://stage.listmonk.rogpe.tech')) return null;
    const path = url.slice('https://stage.listmonk.rogpe.tech'.length);
    if (path === '/api/public/lists') return Response.json([{ uuid: stageNewsletter.uuid }]);
    if (path.startsWith('/api/lists?')) return Response.json({ data: { total: 1, results: [list] } });
    if (state.down) return new Response('{}', { status: 503 });
    if (path === '/api/subscribers' && init.method === 'POST') {
      state.createRequests++;
      const body = JSON.parse(init.body);
      if ([...state.subscribers.values()].some(s => s.email === body.email)) return new Response('{}', { status: 409 });
      if (state.createFault === 'before') { state.createFault = ''; return new Response('{}', { status: 503 }); }
      const sub = { id: state.next++, email: body.email, attribs: body.attribs, status: 'enabled', lists: [{ id: stageNewsletter.id, subscription_status: 'unconfirmed' }] };
      state.subscribers.set(sub.id, sub);
      if (state.createFault === 'after') { state.createFault = ''; throw new Error('resposta perdida após cadastro'); }
      return Response.json({ data: sub });
    }
    if (path.startsWith('/api/subscribers?')) return Response.json({ data: { results: [...state.subscribers.values()] } });
    const optin = path.match(/^\/api\/subscribers\/(\d+)\/optin$/);
    if (optin) {
      state.optinRequests++;
      const fault = state.optinFault;
      state.optinFault = '';
      if (fault === 'refused') return new Response('{}', { status: 429 });
      if (fault === 'before') throw new Error('conexão perdida antes do efeito');
      state.optins++;
      if (fault === 'after') throw new Error('resposta perdida após o efeito');
      if (fault === 'after_503') return new Response('{}', { status: 503 });
      return Response.json({ data: true });
    }
    const one = path.match(/^\/api\/subscribers\/(\d+)$/);
    if (one) {
      const sub = state.subscribers.get(Number(one[1]));
      if (state.unsubscribeOnRead) sub.lists[0].subscription_status = 'unsubscribed';
      return Response.json({ data: sub });
    }
    return new Response('{}', { status: 404 });
  };
  const confirm = id => { state.subscribers.get(id).lists[0].subscription_status = 'confirmed'; };
  return { state, handle, confirm };
}

const stageEnv = { NEWSLETTER_BASE_URL: 'https://stage.listmonk.rogpe.tech', NEWSLETTER_LIST_UUID: stageNewsletter.uuid, LISTMONK_LABS_STAGE_OPTIN_CREDENTIALS: 'u:p', WHATSAPP_NUMERO: '5521999990000' };
const person = (n, extra = {}) => ({ nome: `Pessoa ${n}`, email: `p${n}@example.com`, telefone: '', consentimentoEmail: true, consentimentoWhatsapp: false, interesses: ['kits'], ...extra });
const headers = { origin: ORIGIN };
const join = (base, body) => post(base, '/api/fila', body, headers);

async function settle(app, topic) {
  for (const job of await app.storage.all('outbox')) if (!topic || job.topic === topic) { await app.outbox.retry(job.id); await app.outbox.process(job.id); }
}

test('Listmonk mantém a posse do cadastro e repete apenas a recusa comprovada antes do opt-in', async t => {
  for (const createFault of ['before', 'after']) {
    await t.test(createFault, async t => {
      const mock = listmonkMock();
      mock.state.createFault = createFault;
      mock.state.optinFault = 'refused';
      const lab = await setup({ env: stageEnv, handle: mock.handle });
      t.after(lab.close);
      assert.equal((await join(lab.base, person(1))).status, 201);
      await settle(lab.app, 'listmonk.inscrever');
      assert.equal(mock.state.optins, 0);
      const job = (await lab.app.storage.all('outbox')).find(job => job.topic === 'listmonk.inscrever');
      assert.match(job.lastError, /listmonk_optin_recusado_429/);
      await settle(lab.app, 'listmonk.inscrever');
      await settle(lab.app, 'listmonk.inscrever');
      assert.equal(mock.state.subscribers.size, 1);
      assert.equal(mock.state.createRequests, 2);
      assert.equal(mock.state.optins, 1);
      assert.equal(mock.state.optinRequests, 2);
    });
  }
});

test('fila distingue efeito comprovado pelo usuário de tentativa ambígua e respeita descadastro', async t => {
  for (const fault of ['before', 'after', 'after_503']) {
    await t.test(fault, async t => {
      const mock = listmonkMock();
      mock.state.optinFault = fault;
      const lab = await setup({ env: stageEnv, handle: mock.handle });
      t.after(lab.close);
      await join(lab.base, person(1, { telefone: '+5521999990001', consentimentoWhatsapp: true }));
      await settle(lab.app, 'listmonk.inscrever');
      const [entry] = await lab.app.storage.all('waitlist');
      assert.equal(entry.listmonkOptin, 'revisao');
      assert.equal(mock.state.optinRequests, 1);
      assert.equal(mock.state.optins, fault === 'before' ? 0 : 1);
      await settle(lab.app, 'listmonk.confirmacao');
      assert.equal((await lab.app.storage.get('waitlist', entry.id)).confirmadoEm, undefined);
      if (fault === 'before') mock.state.unsubscribeOnRead = true;
      else mock.confirm(entry.listmonkId);
      await settle(lab.app, 'listmonk.confirmacao');
      if (fault === 'before') await join(lab.base, person(1));
      await settle(lab.app, 'listmonk.inscrever');
      const final = await lab.app.storage.get('waitlist', entry.id);
      assert.equal(final.consentimentos.whatsapp, true);
      assert.equal(final.consentimentos.email, fault !== 'before');
      assert.equal(Boolean(final.confirmadoEm), fault !== 'before');
      assert.equal(mock.state.optinRequests, 1);
      const confirmed = (await lab.app.storage.all('events')).filter(e => e.name === 'doi_confirmed');
      assert.equal(confirmed.length, fault === 'before' ? 0 : 1);
      const revocations = (await lab.app.storage.all('consents')).filter(e => e.acao === 'revogado');
      assert.equal(revocations.length, fault === 'before' ? 1 : 0);
    });
  }
});

test('estado persistido antes do opt-in impede reenvio após falhar a gravação do resultado', async t => {
  const mock = listmonkMock();
  const lab = await setup({ env: stageEnv, handle: mock.handle });
  t.after(lab.close);
  const save = lab.app.storage.save.bind(lab.app.storage);
  let interrupted = false;
  lab.app.storage.save = async (kind, record) => {
    if (kind === 'waitlist' && record.listmonkOptin === 'solicitado' && !interrupted) {
      interrupted = true;
      throw new Error('falha simulada após o efeito');
    }
    return save(kind, record);
  };
  await join(lab.base, person(1));
  await settle(lab.app, 'listmonk.inscrever');
  const [entry] = await lab.app.storage.all('waitlist');
  assert.equal(entry.listmonkOptin, 'revisao');
  assert.equal(mock.state.optinRequests, 1);
  assert.equal(mock.state.optins, 1);
  mock.confirm(entry.listmonkId);
  await settle(lab.app, 'listmonk.confirmacao');
  assert.equal((await lab.app.storage.get('waitlist', entry.id)).canalConfirmacao, 'email');
  assert.equal((await lab.app.storage.all('events')).filter(event => event.name === 'doi_confirmed').length, 1);
});

test('briefing mantém o recibo ambíguo mesmo com novo UUID ou depois de repetir a solicitação', async t => {
  for (const fault of ['before', 'after']) {
    await t.test(fault, async t => {
      const mock = listmonkMock();
      mock.state.optinFault = fault;
      const lab = await setup({ env: stageEnv, handle: mock.handle });
      t.after(lab.close);
      const firstId = crypto.randomUUID();
      const submit = (id, granted = true) => post(lab.base, '/api/newsletter/subscribe',
        { email: 'briefing@example.test', emailConsent: granted }, { 'x-idempotency-key': id });
      assert.equal((await submit(firstId, false)).status, 422);
      const first = await submit(firstId);
      assert.equal(first.status, 409);
      assert.deepEqual(await (await submit(firstId)).json(), await first.json());
      assert.equal((await submit(crypto.randomUUID())).status, 409);
      assert.equal(mock.state.subscribers.size, 1);
      assert.equal(mock.state.optinRequests, 1);
      assert.equal(mock.state.optins, fault === 'before' ? 0 : 1);
      const receipt = await lab.app.storage.get('newsletter', firstId);
      assert.equal(receipt.state, 'pending');
      assert.ok(!JSON.stringify(receipt).includes('briefing@example.test'));
    });
  }
});

test('modelo: telefone E.164, validação com mensagens, posição com bônus e mensagens do WhatsApp', () => {
  assert.equal(toE164('(21) 99999-0001'), '+5521999990001');
  assert.equal(toE164('+351 912 345 678'), '+351912345678');
  assert.equal(toE164('123'), null);
  const { errors } = validateSignup({ nome: '', email: 'x', telefone: '12', consentimentoEmail: false }, { interests });
  assert.deepEqual(Object.keys(errors).sort(), ['consentimentos', 'email', 'nome', 'telefone']);
  assert.match(validateSignup({ nome: 'Ana', email: 'a@b.co', consentimentoWhatsapp: true }, { interests }).errors.telefone, /WhatsApp/);
  assert.equal(validateSignup({ ...person(1), website: 'bot' }, { interests }).errors.formulario, 'Envio recusado');
  const positions = rank([{ id: 'a', sequencia: 1 }, { id: 'b', sequencia: 2 }, { id: 'c', sequencia: 7, indicacoesConfirmadas: 2 }], 5);
  assert.deepEqual([...positions.entries()], [['c', 1], ['a', 2], ['b', 3]]);
  assert.ok(isOptOut('SAIR') && isOptOut(' parar por favor') && !isOptOut('quero sair depois'));
  assert.equal(confirmationCode('Confirmar fila rogpLabs abcd2345'), 'abcd2345');
});

test('homologação nunca usa o CRM de produção', () => {
  const stage = loadConfig({ PUBLIC_ORIGIN: 'https://labs-stage.test', CRM_BASE_URL: 'https://crm.prod', CRM_API_KEY: 'prod' });
  assert.deepEqual(stage.crm, { baseUrl: '', apiKey: '' });
  const prod = loadConfig({ CRM_BASE_URL: 'https://crm.prod', CRM_API_KEY: 'prod', CRM_STAGE_BASE_URL: 'https://crm.stage' });
  assert.equal(prod.crm.baseUrl, 'https://crm.prod');
});

test('fila: posição real, sem duplicar por e-mail ou telefone, consentimentos registrados e consulta com segredo', async t => {
  const listmonk = listmonkMock();
  const ctx = await setup({ env: stageEnv, handle: listmonk.handle });
  t.after(ctx.close);
  const { base, app } = ctx;

  const first = await join(base, person(1, { telefone: '(21) 99999-0001', consentimentoWhatsapp: true, atribuicao: { utm_source: 'instagram', utm_campaign: 'abertura', ref: 'zzzzzzzz' } }));
  assert.equal(first.status, 201);
  const a = await first.json();
  assert.equal(a.posicao, 1);
  assert.match(a.link, new RegExp(`^${ORIGIN}/\\?ref=[a-z2-9]{8}$`));
  assert.match(a.whatsappLink, /^https:\/\/wa\.me\/5521999990000\?text=Confirmar%20fila%20rogpLabs%20/);
  assert.ok(a.segredo);
  assert.equal(JSON.stringify(a).includes('p1@example.com'), false);

  const second = await (await join(base, person(2))).json();
  assert.equal(second.posicao, 2);
  assert.equal(second.whatsappLink, '');

  // Mesmo e-mail com caixa diferente, e mesmo telefone em outro formato: devolve a posição atual, sem segredo.
  const again = await join(base, person(1, { email: 'P1@Example.com' }));
  assert.equal(again.status, 200);
  const repeated = await again.json();
  assert.equal(repeated.posicao, 1); assert.equal(repeated.segredo, undefined); assert.equal(repeated.codigo, a.codigo);
  const byPhone = await (await join(base, person(9, { telefone: '+55 21 99999-0001', consentimentoWhatsapp: true }))).json();
  assert.equal(byPhone.codigo, a.codigo);
  assert.equal((await app.storage.all('waitlist')).length, 2);

  const entry = (await app.storage.all('waitlist')).find(e => e.codigo === a.codigo);
  assert.equal(entry.telefone, '+5521999990001');
  assert.deepEqual(entry.atribuicao, { utm_source: 'instagram', utm_campaign: 'abertura', ref: 'zzzzzzzz' });
  assert.equal(entry.indicadoPor, null);
  const consents = (await app.storage.all('consents')).filter(c => c.fila === entry.id);
  assert.deepEqual(consents.map(c => `${c.canal}:${c.acao}`).sort(), ['email:concedido', 'whatsapp:concedido']);

  const invalid = await join(base, { nome: 'A', email: 'nope' });
  assert.equal(invalid.status, 422);
  assert.ok((await invalid.json()).campos.email);
  assert.equal((await post(base, '/api/fila', person(3), { origin: 'https://evil.test' })).status, 403);

  const me = await fetch(`${base}/api/fila/eu?codigo=${a.codigo}`, { headers: { 'x-fila-segredo': a.segredo } });
  assert.equal((await me.json()).posicao, 1);
  assert.equal((await fetch(`${base}/api/fila/eu?codigo=${a.codigo}`, { headers: { 'x-fila-segredo': 'errado' } })).status, 404);
});

test('indicação só conta depois da confirmação dupla e move quem indicou', async t => {
  const listmonk = listmonkMock();
  const ctx = await setup({ env: { ...stageEnv, FILA_BONUS_INDICACAO: '5' }, handle: listmonk.handle });
  t.after(ctx.close);
  const { base, app } = ctx;
  const people = [];
  for (let n = 1; n <= 7; n++) people.push(await (await join(base, person(n))).json());
  const referrer = people[6];
  assert.equal(referrer.posicao, 7);

  const friend = await (await join(base, person(8, { atribuicao: { ref: referrer.codigo } }))).json();
  await settle(app, 'listmonk.inscrever');
  assert.equal(listmonk.state.optins, 8);
  const status = () => fetch(`${base}/api/fila/eu?codigo=${referrer.codigo}`, { headers: { 'x-fila-segredo': referrer.segredo } }).then(r => r.json());
  assert.equal((await status()).indicacoesConfirmadas, 0);

  // Ainda sem confirmar: a consulta ao Listmonk fica aguardando, sem erro.
  await settle(app, 'listmonk.confirmacao');
  const friendEntry = (await app.storage.all('waitlist')).find(e => e.codigo === friend.codigo);
  const waiting = (await app.storage.all('outbox')).find(j => j.topic === 'listmonk.confirmacao' && j.ref === friendEntry.id);
  assert.equal(waiting.state, 'pendente'); assert.equal(waiting.lastError, '');

  listmonk.confirm(friendEntry.listmonkId);
  await settle(app, 'listmonk.confirmacao');
  const after = await status();
  assert.equal(after.indicacoesConfirmadas, 1);
  // Sequência 7 menos bônus 5 = 2; empata com a segunda inscrição, que chegou antes.
  assert.equal(after.posicao, 3);
  assert.equal((await app.storage.get('waitlist', friendEntry.id)).canalConfirmacao, 'email');
  const events = await app.storage.all('events');
  assert.equal(events.filter(e => e.name === 'doi_confirmed').length, 1);
  assert.equal(events.filter(e => e.name === 'form_submit_success').length, 8);
  assert.equal(JSON.stringify(events).includes('@example.com'), false);

  // Confirmar de novo não credita outra vez.
  await app.outbox.enqueue('listmonk.confirmacao', friendEntry.id, { key: 'repetida' });
  await settle(app, 'listmonk.confirmacao');
  assert.equal((await status()).indicacoesConfirmadas, 1);
});

test('Listmonk fora do ar não quebra o cadastro: a outbox registra tentativas e erro', async t => {
  const listmonk = listmonkMock();
  listmonk.state.down = true;
  const ctx = await setup({ env: stageEnv, handle: listmonk.handle });
  t.after(ctx.close);
  const response = await join(ctx.base, person(1));
  assert.equal(response.status, 201);
  await settle(ctx.app, 'listmonk.inscrever');
  const job = (await ctx.app.storage.all('outbox')).find(j => j.topic === 'listmonk.inscrever');
  assert.equal(job.state, 'pendente'); assert.ok(job.attempts >= 1); assert.match(job.lastError, /listmonk_503/);
  assert.ok(Date.parse(job.nextAt) > Date.now());

  listmonk.state.down = false;
  const retried = await ctx.admin('POST', `/outbox/${job.id}/repetir`);
  assert.equal(retried.status, 200);
  await ctx.app.outbox.process(job.id);
  assert.equal((await ctx.app.storage.get('outbox', job.id)).state, 'feito');
  // CRM não configurado em homologação: o job fica "ignorado", sem tentar a produção.
  assert.equal((await ctx.app.storage.all('outbox')).find(j => j.topic === 'crm.fila').state, 'ignorado');
});

test('WhatsApp: SAIR registra a saída no banco, confirmação pelo código, e só quem tem permissão opera', async t => {
  const ctx = await setup({ env: stageEnv, handle: listmonkMock().handle });
  t.after(ctx.close);
  const a = await (await join(ctx.base, person(1, { telefone: '21999990001', consentimentoWhatsapp: true }))).json();
  const confirm = await (await ctx.admin('POST', '/fila/whatsapp', { telefone: '+5521999990001', mensagem: `Confirmar fila rogpLabs ${a.codigo}` })).json();
  assert.equal(confirm.acao, 'confirmado');
  const out = await (await ctx.admin('POST', '/fila/whatsapp', { telefone: '(21) 99999-0001', mensagem: 'PARAR' })).json();
  assert.equal(out.acao, 'saida_registrada');
  const entry = await ctx.app.storage.get('waitlist', out.fila);
  assert.equal(entry.consentimentos.whatsapp, false); assert.ok(entry.whatsappSaidaEm);
  assert.equal(entry.consentimentos.email, true);
  const log = await (await ctx.admin('GET', `/fila/${entry.id}/consentimentos`)).json();
  assert.deepEqual(log.consentimentos.map(c => `${c.canal}:${c.acao}:${c.origem}`), ['email:concedido:formulario', 'whatsapp:concedido:formulario', 'whatsapp:revogado:whatsapp']);
  const me = await (await fetch(`${ctx.base}/api/fila/eu?codigo=${a.codigo}`, { headers: { 'x-fila-segredo': a.segredo } })).json();
  assert.equal(me.whatsappLink, '');

  const list = await (await ctx.admin('GET', '/fila')).json();
  assert.equal(list.total, 1); assert.equal(list.inscricoes[0].segredoHash, undefined);
  const key = await (await ctx.admin('POST', '/chaves', { nome: 'editor', papel: 'editor' })).json();
  const denied = await fetch(`${ctx.base}/api/admin/fila`, { headers: { authorization: `Bearer ${key.chave}` } });
  assert.equal(denied.status, 403);
});

test('webhook do Chatwoot: só mensagem assinada, recebida e da caixa certa confirma ou retira da fila', async t => {
  const secret = 'segredo-do-webhook';
  const ctx = await setup({ env: { ...stageEnv, CHATWOOT_WEBHOOK_SECRET: secret, CHATWOOT_INBOX_ID: '4' }, handle: listmonkMock().handle });
  t.after(ctx.close);
  const a = await (await join(ctx.base, person(1, { telefone: '21988880001', consentimentoWhatsapp: true }))).json();
  const entry = async () => (await ctx.app.storage.all('waitlist'))[0];
  const send = async (extra = {}, { key = secret, at = Date.now() } = {}) => {
    const body = JSON.stringify({ event: 'message_created', message_type: 'incoming', private: false, inbox: { id: 4 }, sender: { phone_number: '+552188880001' }, content: `Confirmar fila rogpLabs ${a.codigo}`, ...extra });
    const timestamp = String(Math.floor(at / 1000));
    const signature = `sha256=${createHmac('sha256', key).update(`${timestamp}.${body}`).digest('hex')}`;
    return (await fetch(`${ctx.base}/webhooks/chatwoot`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-chatwoot-timestamp': timestamp, 'x-chatwoot-signature': signature }, body })).status;
  };
  assert.equal(await send({}, { key: 'outro' }), 401);
  assert.equal(await send({}, { at: Date.now() - 3600000 }), 401);
  assert.equal(await send({ inbox: { id: 6 } }), 200);
  assert.equal(await send({ message_type: 'outgoing' }), 200);
  assert.equal(await send({ sender: { phone_number: '+5521977770000' } }), 200);
  assert.equal(await send({ sender: {} }), 200);
  assert.equal((await entry()).confirmadoEm, undefined);

  // Número sem o nono dígito, como o WhatsApp entrega contas antigas.
  assert.equal(await send(), 200);
  assert.equal((await entry()).canalConfirmacao, 'whatsapp');
  assert.equal(await send({ content: 'SAIR' }), 200);
  assert.equal((await entry()).consentimentos.whatsapp, false);
});

test('webhook do Chatwoot sem segredo configurado recusa tudo', async t => {
  const ctx = await setup({ env: stageEnv, handle: listmonkMock().handle });
  t.after(ctx.close);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `sha256=${createHmac('sha256', '').update(`${timestamp}.{}`).digest('hex')}`;
  assert.equal((await fetch(`${ctx.base}/webhooks/chatwoot`, { method: 'POST', headers: { 'x-chatwoot-timestamp': timestamp, 'x-chatwoot-signature': signature }, body: '{}' })).status, 401);
});

test('o navegador não pode enviar eventos que só o servidor emite', async t => {
  const ctx = await setup({ env: stageEnv, handle: listmonkMock().handle });
  t.after(ctx.close);
  const body = name => ({ id: crypto.randomUUID(), sessionId: crypto.randomUUID(), name, path: '/', consentVersion: '2026-09-26', properties: { cta: 'entrar-fila' } });
  assert.equal((await post(ctx.base, '/api/events', body('payment_confirmed'), headers)).status, 422);
  assert.equal((await post(ctx.base, '/api/events', body('cta_click'), headers)).status, 202);
});

test('endereço já conhecido no Listmonk: busca sem SQL, sem reenviar confirmação e respeitando quem saiu', async () => {
  const calls = [];
  const base = 'https://stage.listmonk.rogpe.tech';
  const results = [{ id: 8, email: 'outra.ana@example.com', lists: [] }, { id: 7, email: 'ana@example.com', lists: [{ id: stageNewsletter.id, subscription_status: 'unsubscribed' }] }];
  const listmonk = isolatedNewsletter(base, stageNewsletter.uuid, 'u:t', async (url, init) => {
    calls.push(`${init.method} ${url.slice(base.length)}`);
    if (init.method === 'POST') return new Response('{}', { status: 409 });
    return url.includes('query=') ? new Response('{}', { status: 403 }) : Response.json({ data: { results } });
  }, undefined, false);
  assert.deepEqual(await listmonk.join('ana@example.com', 'Ana', {}), { id: 7, status: 'unsubscribed' });
  assert.equal(calls.some(call => call.includes('optin')), false);
  await assert.rejects(listmonk.join('ninguem@example.com', 'N', {}), /listmonk_fora_do_escopo/);
});

test('histórico de consentimentos desempata pelo canal quando os horários coincidem', async t => {
  const ctx = await setup({ env: stageEnv, handle: listmonkMock().handle });
  t.after(ctx.close);
  await join(ctx.base, person(1));
  const [entry] = await ctx.app.storage.all('waitlist');
  const original = ctx.app.storage.all.bind(ctx.app.storage);
  const stamp = { fila: entry.id, criadoEm: '2026-12-22T12:00:00.000Z' };
  ctx.app.storage.all = async table => table === 'consents'
    ? [{ ...stamp, canal: 'whatsapp' }, { ...stamp, canal: 'email' }]
    : original(table);
  const log = await (await ctx.admin('GET', `/fila/${entry.id}/consentimentos`)).json();
  assert.deepEqual(log.consentimentos.map(item => item.canal), ['email', 'whatsapp']);
});
