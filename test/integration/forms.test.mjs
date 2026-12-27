import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { intake, crmPayload } from '../../app/models/lead.mjs';
import { event } from '../../app/models/event.mjs';
import { Store } from '../../lib/store.mjs';
import { createApp } from '../../config/application.mjs';
import { isolatedNewsletter, liveNewsletter, stageNewsletter } from '../../app/services/newsletter.mjs';
import { deliverLead } from '../../app/services/crm.mjs';
import { deliverEvent } from '../../app/services/gateway.mjs';
const valid = { name: 'Teste', email: 'test@example.com', company: 'Validação', interest: 'experiment', context: 'Verificação controlada do laboratório.', consent: true };
test('public input cannot change company, brand or pipeline', () => {
  const record = intake({ ...valid, tenant: 'other', brand: 'rogpe.tech', pipeline: 'support', system: 'other' }, randomUUID());
  assert.equal(record.tenant, 'rogpe'); assert.equal(record.brand, 'rogpLabs'); assert.equal(record.system, 'rogplabs.rogpe.tech'); assert.equal(record.pipeline, 'sales');
  assert.equal(crmPayload(record).brandKey, 'rogpLabs');
  assert.equal(intake({ ...valid, consent: false }, randomUUID()), null);
  assert.equal(intake({ ...valid, website: 'spam' }, randomUUID()), null);
  assert.equal(intake(null, randomUUID()), null);
});
test('events require consent version and allow only categorical dimensions', () => {
  const payload = { id: randomUUID(), sessionId: randomUUID(), name: 'form_field', consentVersion: '2026-09-26', path: '/secret@example.com?email=secret', properties: { field: 'email', email: 'secret@example.com', source: 'secret', target: 'secret', activeSeconds: 99999, value: NaN, context: 'secret' } };
  const record = event(payload, new Set(['/']));
  assert.deepEqual(record.properties, { field: 'email', activeSeconds: 3600 }); assert.equal(record.path, '/404.html'); assert.equal(JSON.stringify(record).includes('secret'), false);
  assert.equal(event({ ...payload, consentVersion: '' }, new Set()), null);
  assert.equal(event({ ...payload, name: 'crm_delivered' }, new Set()), null);
});
test('atomic duplicate intake retains the first complete record', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'labs-store-'));
  try { const store = new Store(dir); await store.init(); const record = intake(valid, randomUUID()); const results = await Promise.all(Array.from({ length: 8 }, () => store.create('leads', record))); assert.equal(results.filter(Boolean).length, 1); assert.equal((await store.get('leads', record.id)).email, valid.email); await assert.rejects(store.get('leads', '../../etc/passwd')); assert.equal(await store.purge(Date.now() + 365 * 86400000), 0); } finally { await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }); }
});
test('CRM retries reconcile the same record ID without posting a duplicate', async () => {
  const record = intake(valid, randomUUID()); let posts = 0, exists = false;
  const request = async (_url, init) => { if (init.method === 'POST') { posts++; exists = true; assert.equal(JSON.parse(init.body).id, record.id); return new Response('{}', { status: 201 }); } return exists ? Response.json({ data: { intakeRequest: { externalId: record.id, brandKey: 'rogpLabs', systemKey: 'rogplabs.rogpe.tech' } } }) : new Response('{}', { status: 404 }); };
  const config = { baseUrl: 'https://crm.test', apiKey: 'test' };
  assert.equal(await deliverLead(record, config, request), true); assert.equal(await deliverLead(record, config, request), true); assert.equal(posts, 1);
});
test('gateway signature and dimensions belong to Labs', async () => {
  const record = event({ id: randomUUID(), sessionId: randomUUID(), name: 'page_view', path: '/', consentVersion: '2026-09-26' }, new Set(['/']));
  await deliverEvent(record, { url: 'https://gateway.test', source: 'urn:rogpe:rogplabs:production', key: 'x'.repeat(32) }, async (_url, init) => { const payload = JSON.parse(init.body); assert.equal(payload.data.brand, 'rogpLabs'); assert.match(init.headers['x-rogpe-signature'], /^v1=[0-9a-f]{64}$/); return new Response('{}', { status: 202 }); });
});
test('HTTP intake, duplicate, consent, newsletter isolation, routing and static errors', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'labs-http-')); let server; let subscriptionPosts = 0;
  const replacementList = randomUUID();
  try {
    await writeFile(join(dir, 'sitemap.xml'), '<urlset><url><loc>https://rogplabs.rogpe.tech/</loc></url></urlset>'); await writeFile(join(dir, 'index.html'), '<h1>Labs</h1>'); await writeFile(join(dir, '404.html'), '<h1>404</h1>');
    const app = await createApp({ root: dir, dataDir: join(dir, 'data'), config: { PUBLIC_ORIGIN: 'https://labs-stage.test', NEWSLETTER_LIST_UUID: replacementList }, request: async (url, init) => { if (url.endsWith('/api/public/lists')) return Response.json([{ uuid: replacementList }]); subscriptionPosts++; assert.deepEqual(JSON.parse(init.body).list_uuids, [replacementList]); return Response.json({}); } });
    server = app.server; await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); const base = `http://127.0.0.1:${server.address().port}`;
    const id = randomUUID(), init = { method: 'POST', headers: { 'content-type': 'application/json', 'x-idempotency-key': id }, body: JSON.stringify(valid) };
    const first = await fetch(`${base}/api/leads`, init); assert.equal(first.status, 201); const result = await first.json(); assert.match(result.reference, /^LABS-/); assert.equal(JSON.stringify(result).includes(valid.email), false);
    const repeat = await fetch(`${base}/api/leads`, init); assert.equal(repeat.status, 200); assert.equal((await repeat.json()).reference, result.reference);
    assert.equal((await app.storage.get('leads', id)).brand, 'rogpLabs');
    assert.equal((await fetch(`${base}/api/leads`, { ...init, headers: { ...init.headers, origin: 'https://evil.test' } })).status, 403);
    assert.equal((await fetch(`${base}/api/events`, { ...init, body: '{}' })).status, 422);
    assert.equal((await fetch(`${base}/api/newsletter/subscribe`, { ...init, body: JSON.stringify({ email: valid.email }) })).status, 422);
    const newsletter = { ...init, body: JSON.stringify({ emailConsent: true, email: valid.email, list_uuids: ['other'] }) };
    const accepted = await fetch(`${base}/api/newsletter/subscribe`, newsletter);
    assert.equal(accepted.status, 202);
    const receipt = await accepted.json();
    assert.match(receipt.reference, /^LABS-N-/);
    assert.deepEqual(await (await fetch(`${base}/api/newsletter/subscribe`, newsletter)).json(), receipt);
    assert.equal(subscriptionPosts, 1);
    assert.equal((await fetch(`${base}/missing`)).status, 404); assert.equal((await fetch(`${base}/`, { method: 'HEAD' })).status, 200);
  } finally { if (server) await new Promise(resolve => server.close(resolve)); await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }); }
});

test('newsletter fails closed if its own public list is missing', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'labs-newsletter-')); let server; let posts = 0;
  try {
    await writeFile(join(dir, 'sitemap.xml'), '<urlset/>');
    const app = await createApp({root:dir, dataDir:join(dir,'data'), config:{}, request:async (_url, init) => { if(init.method === 'POST') posts++; return Response.json([{ uuid: randomUUID() }]); }});
    server=app.server; await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const r=await fetch(`http://127.0.0.1:${server.address().port}/api/newsletter/subscribe`,{method:'POST',headers:{'content-type':'application/json','x-idempotency-key':randomUUID()},body:JSON.stringify({emailConsent:true,email:valid.email})});
    assert.equal(r.status,503); assert.equal(posts,0);
  } finally { if(server) await new Promise(resolve=>server.close(resolve)); await rm(dir,{recursive:true,force:true}); }
});

test('contact records independent reply permissions and withholds unapproved channels from Twenty', () => {
  const whatsapp = '+5511999999999';
  const id = randomUUID();
  const whatsappOnly = intake({ ...valid, emailConsent: false, whatsappConsent: true, whatsapp }, id);
  assert.equal(whatsappOnly.whatsapp, whatsapp);
  assert.equal(crmPayload(whatsappOnly).contactEmail, '');
  assert.match(crmPayload(whatsappOnly).context, /WhatsApp autorizado/);
  const emailOnly = intake({ ...valid, emailConsent: true, whatsappConsent: false, whatsapp }, id);
  assert.equal(emailOnly.whatsapp, '');
  assert.equal(crmPayload(emailOnly).contactEmail, valid.email);
  assert.equal(intake({ ...valid, emailConsent: false, whatsappConsent: false }, id), null);
  assert.equal(intake({ ...valid, emailConsent: false, whatsappConsent: true, whatsapp: '123' }, id), null);
});

test('newsletter holds ambiguous upstream effects and rejects the production list in a staging origin', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'labs-newsletter-receipt-'));
  const productionList = '00329d73-0df1-435b-ab44-ee105ec9b6a7';
  const stageList = randomUUID();
  let posts = 0;
  let submittedLists;
  let server;
  try {
    await writeFile(join(dir, 'sitemap.xml'), '<urlset/>');
    const replacementList = randomUUID();
    const config = {
      PUBLIC_ORIGIN: 'https://labs-stage.test',
      NEWSLETTER_LIST_UUID: productionList,
      NEWSLETTER_PRODUCTION_LIST_UUID: replacementList,
    };
    const request = async (_url, init) => {
      if (!init.method) return Response.json([{ uuid: stageList }]);
      posts++;
      submittedLists = JSON.parse(init.body).list_uuids;
      throw new Error('lost upstream response');
    };
    const open = async () => {
      const app = await createApp({ root: dir, dataDir: join(dir, 'data'), config, request });
      server = app.server;
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      return `http://127.0.0.1:${server.address().port}/api/newsletter/subscribe`;
    };
    const init = { method: 'POST', headers: { 'content-type': 'application/json', 'x-idempotency-key': randomUUID() }, body: JSON.stringify({ emailConsent: true, email: valid.email }) };
    let endpoint = await open();
    assert.equal((await fetch(endpoint, init)).status, 503);
    assert.equal(posts, 0);
    await new Promise(resolve => server.close(resolve));
    config.NEWSLETTER_LIST_UUID = replacementList.toUpperCase();
    endpoint = await open();
    assert.equal((await fetch(endpoint, init)).status, 503);
    assert.equal(posts, 0);
    await new Promise(resolve => server.close(resolve));
    config.NEWSLETTER_LIST_UUID = stageList;
    endpoint = await open();
    const ambiguous = await fetch(endpoint, init);
    assert.equal(ambiguous.status, 409);
    const receipt = await ambiguous.json();
    assert.match(receipt.reference, /^LABS-N-/);
    await new Promise(resolve => server.close(resolve));
    endpoint = await open();
    assert.deepEqual(await (await fetch(endpoint, init)).json(), receipt);
    assert.equal(posts, 1);
    assert.deepEqual(submittedLists, [stageList]);
  } finally {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test('newsletter never replays an accepted receipt from another list or posts again', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'labs-newsletter-scope-'));
  let server;
  try {
    await writeFile(join(dir, 'sitemap.xml'), '<urlset/>');
    const config = { PUBLIC_ORIGIN: 'https://labs-stage.test', NEWSLETTER_LIST_UUID: randomUUID() };
    let providerReads = 0;
    const app = await createApp({
      root: dir,
      dataDir: join(dir, 'data'),
      config,
      request: async () => { providerReads++; return Response.json([]); },
    });
    const id = randomUUID();
    await app.storage.create('newsletter', {
      id, reference: 'LABS-N-SCOPE', state: 'accepted', scope: 'different-list', createdAt: new Date().toISOString(),
    });
    server = app.server;
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const result = await fetch(`http://127.0.0.1:${server.address().port}/api/newsletter/subscribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-idempotency-key': id },
      body: JSON.stringify({ email: valid.email, emailConsent: true }),
    });
    assert.equal(result.status, 409);
    assert.deepEqual(await result.json(), { error: 'confirmation_unknown', reference: 'LABS-N-SCOPE' });
    assert.equal(providerReads, 0);
  } finally {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test('production newsletter sends one confirmation through its dedicated list and rejects an overbroad credential', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'labs-live-newsletter-'));
  const list = { ...liveNewsletter, optin: 'double', type: 'public', status: 'active' };
  let server;
  let visibleLists = [list, { ...list, id: 7 }];
  let creations = 0;
  let confirmations = 0;
  const request = async (url, init) => {
    const { pathname } = new URL(url);
    if (pathname === '/api/public/lists') return Response.json([{ uuid: list.uuid }]);
    assert.match(init.headers.authorization, /^Basic /);
    if (pathname === '/api/lists') return Response.json({ data: { total: visibleLists.length, results: visibleLists } });
    if (pathname === '/api/subscribers') {
      creations++;
      const payload = JSON.parse(init.body);
      assert.deepEqual(payload.lists, [list.id]);
      assert.equal(payload.preconfirm_subscriptions, false);
      if (creations > 1) return new Response(null, { status: 409 });
      return Response.json({ data: { id: 101, lists: [{ id: list.id, subscription_status: 'unconfirmed' }] } });
    }
    assert.equal(pathname, '/api/subscribers/101/optin');
    confirmations++;
    return Response.json({ data: true });
  };
  const submit = (base, id = randomUUID()) => fetch(`${base}/api/newsletter/subscribe`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-idempotency-key': id },
    body: JSON.stringify({ email: valid.email, emailConsent: true, list_uuids: ['untrusted'] }),
  });
  async function open(config) {
    const app = await createApp({ root: dir, dataDir: join(dir, 'data'), config, request });
    server = app.server;
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${server.address().port}`;
  }
  try {
    await writeFile(join(dir, 'sitemap.xml'), '<urlset/>');
    const config = { LISTMONK_LABS_OPTIN_CREDENTIALS: 'labs-test:fixture' };
    let base = await open({});
    assert.equal((await submit(base)).status, 503);
    await new Promise(resolve => server.close(resolve));
    base = await open(config);
    assert.equal((await submit(base)).status, 503);
    assert.equal(creations, 0);
    await new Promise(resolve => server.close(resolve));

    visibleLists = [list];
    base = await open(config);
    const id = randomUUID();
    const first = await submit(base, id);
    assert.equal(first.status, 202);
    const receipt = await first.json();
    assert.deepEqual(await (await submit(base, id)).json(), receipt);
    assert.equal((await submit(base)).status, 409);
    assert.equal(creations, 2);
    assert.equal(confirmations, 1);
  } finally {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});

test('production credentials travel to the internal Listmonk DNS only when explicitly bound', async () => {
  const internalUrl = 'http://listmonk-production:9000';
  const calls = [];
  const request = async (url, init) => {
    calls.push({ url, redirect: init.redirect });
    return Response.json({ data: { total: 1, results: [{ ...liveNewsletter, optin: 'double', type: 'public', status: 'active' }] } });
  };
  assert.equal(isolatedNewsletter(internalUrl, liveNewsletter.uuid, 'labs:fixture', request), null);
  const externalUrl = 'http://listmonk.example.com:9000';
  assert.equal(isolatedNewsletter(externalUrl, liveNewsletter.uuid, 'labs:fixture', request, externalUrl), null);
  const provider = isolatedNewsletter(internalUrl, liveNewsletter.uuid, 'labs:fixture', request, internalUrl);
  assert.equal(await provider.ready(), true);
  assert.deepEqual(calls, [{ url: `${internalUrl}/api/lists?page=1&per_page=2`, redirect: 'error' }]);
});

test('stage can prove the same scoped opt-in adapter on its own list', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'labs-stage-scoped-optin-'));
  const list = { ...stageNewsletter, optin: 'double', type: 'public', status: 'active' };
  const writes = [];
  let server;
  try {
    await writeFile(join(dir, 'sitemap.xml'), '<urlset/>');
    const app = await createApp({
      root: dir,
      dataDir: join(dir, 'data'),
      config: {
        PUBLIC_ORIGIN: 'https://labs-stage.test',
        NEWSLETTER_BASE_URL: 'https://stage.listmonk.rogpe.tech',
        NEWSLETTER_LIST_UUID: list.uuid,
        LISTMONK_LABS_STAGE_OPTIN_CREDENTIALS: 'stage-test:fixture',
      },
      request: async (target, init) => {
        const url = new URL(target);
        assert.equal(url.origin, 'https://stage.listmonk.rogpe.tech');
        if (url.pathname === '/api/public/lists') return Response.json([{ uuid: list.uuid }]);
        assert.equal(init.headers.authorization, `Basic ${Buffer.from('stage-test:fixture').toString('base64')}`);
        if (url.pathname === '/api/lists') return Response.json({ data: { total: 1, results: [list] } });
        writes.push(url.pathname);
        if (url.pathname === '/api/subscribers') {
          assert.deepEqual(JSON.parse(init.body).lists, [list.id]);
          return Response.json({ data: { id: 102, lists: [{ id: list.id, subscription_status: 'unconfirmed' }] } });
        }
        return Response.json({ data: true });
      },
    });
    server = app.server;
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const result = await fetch(`http://127.0.0.1:${server.address().port}/api/newsletter/subscribe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-idempotency-key': randomUUID() },
      body: JSON.stringify({ email: valid.email, emailConsent: true }),
    });
    assert.equal(result.status, 202);
    assert.deepEqual(writes, ['/api/subscribers', '/api/subscribers/102/optin']);
  } finally {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});
test('contact accepts the same WhatsApp formats as the waitlist and explains each invalid field', async t => {
  for (const whatsapp of ['(11) 90000-0000', '11 90000-0000', '11900000000', '+55 11 90000-0000', '+5511900000000']) {
    assert.equal(intake({ ...valid, consent: undefined, emailConsent: false, whatsappConsent: true, whatsapp }, randomUUID()).whatsapp, '+5511900000000', whatsapp);
  }
  const dir = await mkdtemp(join(tmpdir(), 'labs-contact-')); await writeFile(join(dir, 'index.html'), 'ok');
  const app = await createApp({ root: dir, dataDir: join(dir, 'data'), config: { PUBLIC_ORIGIN: 'https://labs.test' }, request: async () => new Response('{}', { status: 503 }) });
  await new Promise(done => app.server.listen(0, '127.0.0.1', done));
  t.after(async () => { app.server.close(); await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }); });
  const send = async body => { const response = await fetch(`http://127.0.0.1:${app.server.address().port}/api/leads`, { method: 'POST', headers: { origin: 'https://labs.test', 'content-type': 'application/json', 'x-idempotency-key': randomUUID() }, body: JSON.stringify(body) }); return [response.status, await response.json()]; };
  const form = { ...valid, consent: undefined, emailConsent: true, whatsappConsent: false };
  const [status, reply] = await send({ ...form, name: '', email: 'x', interest: '', context: 'curto', emailConsent: false });
  assert.equal(status, 422); assert.equal(reply.error, 'invalid_input'); assert.deepEqual(Object.keys(reply.campos).sort(), ['context', 'email', 'emailConsent', 'interest', 'name']);
  assert.deepEqual(Object.keys((await send({ ...form, whatsappConsent: true, whatsapp: '' }))[1].campos), ['whatsapp']);
  assert.match((await send({ ...form, whatsapp: '123' }))[1].campos.whatsapp, /DDD/);
  assert.equal((await send({ ...form, whatsappConsent: true, whatsapp: '(11) 90000-0000' }))[0], 201);
  assert.equal((await app.storage.all('leads'))[0].whatsapp, '+5511900000000');
});
