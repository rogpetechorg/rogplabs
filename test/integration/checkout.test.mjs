import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { accessMailer } from '../../app/mailers/access-mailer.mjs';
import { INSTITUTIONAL_FOOTER, renderRefundHtml, renderRefundText } from '../../app/mailers/refund-mailer.mjs';
import { setup, post, until, ORIGIN } from '../support.mjs';

const buyer = { produto: 'kit-teste', nome: 'Ana Teste', email: 'ana@example.com', cpfCnpj: '529.982.247-25', metodo: 'pix', aceite: true };

test('compra Pix: validação, cobrança, webhook idempotente, sessão restrita e arquivo protegido', async () => {
  const { base, asaas, config, close } = await setup();
  try {
    const invalid = await post(base, '/api/pedidos', { ...buyer, cpfCnpj: '123' }, { 'x-idempotency-key': randomUUID() });
    assert.equal(invalid.status, 422); assert.ok((await invalid.json()).campos.cpfCnpj);
    assert.equal((await post(base, '/api/pedidos', { ...buyer, produto: 'rascunho' }, { 'x-idempotency-key': randomUUID() })).status, 404);
    const id = randomUUID();
    const created = await post(base, '/api/pedidos', buyer, { 'x-idempotency-key': id });
    assert.equal(created.status, 201);
    const order = await created.json();
    assert.equal(order.pix.copiaECola, '000201PIX'); assert.equal(asaas.reference, id);
    assert.equal((await post(base, '/api/pedidos', buyer, { 'x-idempotency-key': id })).status, 409); assert.equal(asaas.charges, 1);
    const status = () => fetch(`${base}/api/pedidos/${id}`, { headers: { 'x-pedido-segredo': order.segredo } });
    assert.equal((await fetch(`${base}/api/pedidos/${id}`, { headers: { 'x-pedido-segredo': 'errado' } })).status, 404);
    assert.equal((await (await status()).json()).estado, 'aguardando');
    assert.equal((await fetch(`${base}/api/acesso/eu`)).status, 401);
    const hook = body => post(base, '/webhooks/asaas', body, { 'asaas-access-token': config.ASAAS_WEBHOOK_TOKEN });
    assert.equal((await post(base, '/webhooks/asaas', {}, { 'asaas-access-token': 'x' })).status, 401);
    const evt = { id: 'evt_1', event: 'PAYMENT_RECEIVED', payment: { id: 'pay_1', status: 'RECEIVED', externalReference: id } };
    assert.equal((await hook(evt)).status, 200);
    assert.equal((await (await hook(evt)).json()).duplicate, true);
    await until(() => asaas.mails.length);
    assert.equal(asaas.mails.length, 1); assert.deepEqual([asaas.mails[0].from_email, asaas.mails[0].headers], ['rogpLabs <loja@example.com>', [{ 'Reply-To': 'contato@example.com' }, { 'X-Mailin-Tag': 'marca:rogplabs,magic_link' }]]); assert.match(asaas.mails[0].data.link, /\/acesso\/\?entrar=/);
    const paid = await status(); const cookie = paid.headers.get('set-cookie');
    assert.equal((await paid.json()).estado, 'pago'); assert.match(cookie, /labs_acesso=.*HttpOnly.*Secure/);
    const session = { cookie: cookie.split(';')[0] };
    const me = await (await fetch(`${base}/api/acesso/eu`, { headers: session })).json();
    assert.equal(me.escopo, 'pedido'); assert.equal(me.produtos[0].conteudo.prompts[0].texto, 'texto'); assert.equal(me.email.includes('ana@'), false);
    const file = await fetch(base + me.produtos[0].conteudo.arquivos[0].url, { headers: session });
    assert.equal(await file.text(), 'ZIPDATA');
    assert.equal((await fetch(`${base}/api/acesso/arquivos/kit-teste/skill.zip`)).status, 403);
    assert.equal((await fetch(`${base}/api/acesso/arquivos/kit-teste/..%2F..%2Fproducts%2Fkit-teste.json`, { headers: session })).status, 404);
    // Link por e-mail vale uma vez e abre a conta completa.
    const token = decodeURIComponent(asaas.mails[0].data.link.split('entrar=')[1]);
    const entrar = await post(base, '/api/acesso/entrar', { token }, { origin: ORIGIN });
    assert.equal(entrar.status, 200);
    assert.equal((await post(base, '/api/acesso/entrar', { token })).status, 401);
    const conta = { cookie: entrar.headers.get('set-cookie').split(';')[0] };
    assert.equal((await (await fetch(`${base}/api/acesso/eu`, { headers: conta })).json()).escopo, 'conta');
    // O link do cliente não abre a administração.
    assert.equal((await post(base, '/api/admin/sessao/entrar', { token })).status, 401);
    // Estorno revoga.
    await hook({ id: 'evt_2', event: 'PAYMENT_REFUNDED', payment: { id: 'pay_1', status: 'REFUNDED', externalReference: id } });
    assert.equal((await (await fetch(`${base}/api/acesso/eu`, { headers: conta })).json()).produtos.length, 0);
  } finally { await close(); }
});

test('consulta reconcilia com o Asaas quando o webhook não chega; gratuito e pedido de link não revelam cliente', async () => {
  const { base, asaas, close } = await setup();
  try {
    const id = randomUUID();
    const order = await (await post(base, '/api/pedidos', { ...buyer, metodo: 'cartao' }, { 'x-idempotency-key': id })).json();
    assert.match(order.invoiceUrl, /asaas/); assert.equal(order.pix, undefined);
    asaas.status = 'CONFIRMED';
    const result = await (await fetch(`${base}/api/pedidos/${id}`, { headers: { 'x-pedido-segredo': order.segredo } })).json();
    assert.equal(result.estado, 'pago');
    await until(() => asaas.mails.length);
    const before = asaas.mails.length;
    assert.equal((await post(base, '/api/acesso/link', { email: 'ninguem@example.com' })).status, 202);
    assert.equal(asaas.mails.length, before);
    assert.equal((await post(base, '/api/acesso/link', { email: 'ana@example.com' })).status, 202);
    await until(() => asaas.mails.length > before);
    assert.equal(asaas.mails.length, before + 1);
    assert.equal((await post(base, '/api/pedidos', { produto: 'aula-livre', email: 'b@example.com', aceite: true })).status, 202);
    assert.equal((await post(base, '/api/pedidos', { produto: 'aula-livre', email: 'b@example.com' })).status, 422);
    assert.equal((await post(base, '/api/pedidos', buyer, { 'x-idempotency-key': randomUUID(), origin: 'https://evil.test' })).status, 403);
  } finally { await close(); }
});

test('catálogo público mostra só publicados e nunca o conteúdo protegido', async () => {
  const { base, close } = await setup();
  try {
    const { produtos } = await (await fetch(`${base}/api/produtos`)).json();
    assert.deepEqual(produtos.map(p => p.id).sort(), ['aula-livre', 'kit-teste']);
    assert.equal(JSON.stringify(produtos).includes('texto'), false);
    assert.equal(produtos.find(p => p.id === 'kit-teste').prompts, 1);
    assert.equal((await fetch(`${base}/api/produtos/rascunho`)).status, 404);
  } finally { await close(); }
});

test('pedido de link responde igual e sem esperar o e-mail, e a falha do envio fica na auditoria', async t => {
  let release, mode = 'espera';
  const waiting = new Promise(done => { release = done; });
  const handle = async url => {
    if (!url.endsWith('/api/tx') || mode === 'normal') return null;
    if (mode === 'espera') await waiting;
    return new Response('{}', { status: 500 });
  };
  const lab = await setup({ handle }); t.after(lab.close);
  await lab.admin('POST', '/acessos/conceder', { email: 'cliente@example.com', produto: 'kit-teste' });
  const ask = async email => { const response = await post(lab.base, '/api/acesso/link', { email }); return [response.status, await response.text()]; };
  // O envio está preso: se a resposta esperasse por ele, o teste não passaria daqui.
  assert.deepEqual(await ask('cliente@example.com'), await ask('ninguem@example.com'));
  const failures = async () => (await lab.app.storage.all('audit')).filter(item => item.acao === 'acesso.link_falhou');
  assert.equal((await failures()).length, 0);
  release(); mode = 'recusa';
  await until(async () => (await failures()).length);
  const [failure, ...others] = await failures(); assert.equal(others.length, 0);
  assert.equal(JSON.stringify(failure).includes('cliente@'), false);
});

test('CPF inválido explica o motivo sem citar o provedor de pagamento', async t => {
  const lab = await setup(); t.after(lab.close);
  const { campos } = await (await post(lab.base, '/api/pedidos', { ...buyer, cpfCnpj: '123' }, { 'x-idempotency-key': randomUUID() })).json();
  assert.match(campos.cpfCnpj, /CPF ou CNPJ/); assert.doesNotMatch(campos.cpfCnpj, /asaas/i);
});

test('sem remetente a loja não envia e-mail nenhum, para nunca usar o padrão do Listmonk', async t => {
  const lab = await setup({ env: { ACCESS_MAIL_FROM: ' ', ACCESS_MAIL_REFUND_TEMPLATE_ID: '9' } }); t.after(lab.close);
  const { recursos } = await (await fetch(`${lab.base}/healthz`)).json();
  assert.deepEqual([recursos.email, recursos.emailReembolso], [false, false]);
  await lab.admin('POST', '/acessos/conceder', { email: 'cliente@example.com', produto: 'kit-teste' });
  await post(lab.base, '/api/acesso/link', { email: 'cliente@example.com' });
  await new Promise(r => setTimeout(r, 100));
  assert.equal(lab.asaas.mails.length, 0);
});

test('e-mail que dá acesso sai só em texto simples com tag de segurança: compra, gratuito, área do cliente, administração e suporte', async t => {
  const lab = await setup(); t.after(lab.close);
  const id = randomUUID();
  await post(lab.base, '/api/pedidos', buyer, { 'x-idempotency-key': id });
  await post(lab.base, '/webhooks/asaas', { id: 'evt_t', event: 'PAYMENT_RECEIVED', payment: { id: 'pay_1', status: 'RECEIVED', externalReference: id } }, { 'asaas-access-token': lab.config.ASAAS_WEBHOOK_TOKEN });
  await post(lab.base, '/api/pedidos', { produto: 'aula-livre', email: 'b@example.com', aceite: true });
  await post(lab.base, '/api/acesso/link', { email: buyer.email });
  await post(lab.base, '/api/admin/sessao/link', { email: 'chefe@example.com' });
  await lab.admin('POST', '/acessos/conceder', { email: 'manual@example.com', produto: 'kit-teste', enviarLink: true });
  await lab.admin('POST', '/acessos/link', { email: 'manual@example.com' });
  await until(() => lab.asaas.mails.length >= 6);
  assert.equal(lab.asaas.mails.length, 6);
  for (const mail of lab.asaas.mails) {
    assert.match(mail.data.link, /\?entrar=/);
    assert.equal(mail.content_type, 'plain');
    assert.equal(mail.template_id, 7);
    // O Listmonk junta uma segunda parte ao e-mail por `altbody`; `body` e `subject` trocariam o modelo.
    assert.deepEqual(Object.keys(mail).sort(), ['content_type', 'data', 'from_email', 'headers', 'subscriber_email', 'template_id']);
    assert.deepEqual(
      [mail.from_email, mail.headers, mail.data.validade],
      ['rogpLabs <loja@example.com>', [{ 'Reply-To': 'contato@example.com' }, { 'X-Mailin-Tag': 'marca:rogplabs,magic_link' }], '30 minutos'],
    );
  }

  // Sem ACCESS_MAIL_REPLY_TO explícita, Reply-To cai no atendimento padrão (contato@rogpe.tech).
  const fallback = await setup({ env: { ACCESS_MAIL_REPLY_TO: '' } }); t.after(fallback.close);
  await post(fallback.base, '/api/admin/sessao/link', { email: 'chefe@example.com' });
  assert.deepEqual(fallback.asaas.mails.at(-1).headers, [{ 'Reply-To': 'contato@rogpe.tech' }, { 'X-Mailin-Tag': 'marca:rogplabs,magic_link' }]);

  // Mesmo se alguém passar altbody para um mailer de acesso (html: false), ele é ignorado.
  const sent = [];
  const plainMailer = accessMailer({ baseUrl: 'http://listmonk', credentials: 'u:p', templateId: 7, from: 'rogpLabs <loja@example.com>', replyTo: 'contato@rogpe.tech' }, async (_, init) => {
    sent.push(JSON.parse(init.body));
    return Response.json({ data: true });
  });
  assert.equal(await plainMailer.send('x@example.com', { link: 'https://rogplabs.rogpe.tech/acesso/?entrar=tok' }, { altbody: '<a href="x">nao</a>' }), true);
  assert.equal(sent[0].content_type, 'plain');
  assert.equal('altbody' in sent[0], false);
  assert.deepEqual(sent[0].headers, [{ 'Reply-To': 'contato@rogpe.tech' }, { 'X-Mailin-Tag': 'marca:rogplabs,magic_link' }]);
});

test('modelos de e-mail: acesso só em texto com rodapé, reembolso na cor da marca com escape contra XSS e versão em texto', async () => {
  const folder = new URL('../../app/mailers/', import.meta.url);
  const text = await readFile(new URL('access-mailer.txt', folder), 'utf8');
  assert.doesNotMatch(text, /<[a-z!/]/i);
  assert.doesNotMatch(text, /<a\s+href/i);
  assert.match(text, /^\{\{ \.Tx\.Data\.link \| Safe \}\}$/m); // sozinho na linha, para o cliente de e-mail reconhecer o endereço
  assert.match(text, /^rogpLabs$/m);
  assert.match(text, /R\.G\.P\. Tecnologia Ltda · CNPJ 44\.264\.280\/0001-10/);

  for (const name of (await readdir(folder)).filter(file => file.endsWith('.html'))) {
    const html = await readFile(new URL(name, folder), 'utf8');
    assert.doesNotMatch(html, /Data\.link|entrar=|token|senha|convite/i, name);
    assert.doesNotMatch(html, /\|\s*Safe\b/, `${name}: modelo HTML não pode desativar o escape do Go html/template`);
    assert.doesNotMatch(html, /<script\b/i, name);
  }

  const refundHtml = await readFile(new URL('refund-mailer.html', folder), 'utf8');
  for (const token of ['#5a35c8', '#42279f', '#f1edff', '#1c1433', '#544a70', '#d6cdf0', 'rogpLabs', 'Recurso', 'Valor reembolsado', 'Pedido', INSTITUTIONAL_FOOTER]) {
    assert.ok(refundHtml.includes(token), `refund-mailer.html sem ${token}`);
  }
  assert.doesNotMatch(refundHtml, /\b(?:Rogp Labs|ROGPLABS|CanaBiz|Cannabiz|Canabiz|ROGP Pay|ROGP Payments)\b/);
  assert.doesNotMatch(refundHtml, /\b(?:rogppay|checkout|webhook|deploy)\b/i);

  const malicious = { titulo: '<script>alert("xss")</script> & Curso "A"', valor: 'R$ 99,90', pedido: '"><img src=x onerror=alert(1)>' };
  const renderedHtml = renderRefundHtml(malicious);
  assert.doesNotMatch(renderedHtml, /<script>|<img\s+src=x/i);
  assert.ok(renderedHtml.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; Curso &quot;A&quot;'));
  assert.ok(renderedHtml.includes('&quot;&gt;&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(renderedHtml.includes(INSTITUTIONAL_FOOTER));

  const renderedText = renderRefundText({ titulo: 'Curso de Agentes', valor: 'R$ 99,90', pedido: 'ped-123' });
  assert.doesNotMatch(renderedText, /<[a-z!/]/i);
  for (const part of ['rogpLabs', 'Curso de Agentes', 'R$ 99,90', 'ped-123', 'contato@rogpe.tech', INSTITUTIONAL_FOOTER]) {
    assert.ok(renderedText.includes(part), `renderRefundText sem ${part}`);
  }
});

test('telas não mostram nome de variável nem de sistema interno', async () => {
  const folder = new URL('../../app/views/', import.meta.url);
  for (const name of (await readdir(folder, { recursive: true })).filter(file => file.endsWith('.astro'))) {
    const page = (await readFile(new URL(name, folder), 'utf8')).replace(/^---[\s\S]*?\n---/, '').replace(/<(script|style)[\s\S]*?<\/\1>|<!--[\s\S]*?-->|href="[^"]*"/g, '');
    assert.doesNotMatch(page, /\b[A-Z]{2,}(?:_[A-Z]+)+\b/, name);
    assert.doesNotMatch(page, /listmonk|dokploy|chatwoot|rogp-?pay\b|sandbox|homologação/i, name);
  }
});
