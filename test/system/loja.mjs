// Jornada da loja no navegador: menu, radar, registro, curso, compra Pix, área do cliente e fila.
// A aplicação é a real, com o build de dist/. Asaas e Listmonk são simulados: nada é cobrado nem enviado.
// Uso: pnpm build && TEST_TOOLS_PACKAGE=<pasta com @playwright/test>/package.json pnpm test:e2e
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { setup } from '../support.mjs';

const require = createRequire(process.env.TEST_TOOLS_PACKAGE || resolve('.launch-local/tools/package.json'));
const { chromium } = require('@playwright/test');
const output = process.env.ARTIFACT_DIR || resolve('.launch-local/artifacts/e2e');
await mkdir(output, { recursive: true });

const freePort = () => new Promise(done => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });

async function abrir(t, { viewport = { width: 1440, height: 900 }, env = {}, handle } = {}) {
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const ctx = await setup({ root: resolve('dist'), port, handle, env: { PUBLIC_ORIGIN: origin, ...env } });
  t.after(ctx.close);
  const { produtos } = JSON.parse(await readFile('db/seeds/produtos.json', 'utf8'));
  const { prevenda } = JSON.parse(await readFile('config/lancamento.json', 'utf8'));
  assert.equal((await ctx.admin('POST', '/produtos/importar', { produtos })).status, 200);
  for (const id of prevenda) assert.equal((await ctx.admin('POST', `/produtos/${id}/publicar`)).status, 200);
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--disable-dev-shm-usage', '--no-sandbox'] });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport, timezoneId: 'America/Sao_Paulo' });
  context.setDefaultTimeout(10000);
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (r.url().startsWith(origin) && r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
  const foto = nome => page.screenshot({ path: join(output, `${nome}.png`), fullPage: true });
  return { ...ctx, origin, browser, page, errors, foto };
}

// O exemplo de negócios também tem um botão Recusar; aqui vale o do aviso de medição.
const semMedicao = page => page.locator('.measurement-notice').getByRole('button', { name: 'Recusar', exact: true }).click();
const semEstouro = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `estouro horizontal em ${page.url()}`);

// Contraste do texto com o fundo do próprio botão (WCAG AA). Pega cor herdada que apaga o rótulo.
async function legivel(locator) {
  const razao = await locator.evaluate(el => {
    const lum = cor => { const v = cor.match(/[\d.]+/g).slice(0, 3).map(x => { const c = x / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const { color, backgroundColor } = getComputedStyle(el);
    const [a, b] = [lum(color), lum(backgroundColor)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });
  assert.ok(razao >= 4.5, `texto do botão com contraste ${razao.toFixed(2)}`);
}

async function comprar(page) {
  const form = page.locator('[data-checkout-form]');
  await form.getByRole('button', { name: 'Gerar cobrança' }).click();
  await form.locator('[data-error=email]:not([hidden])').waitFor();
  await form.getByLabel('Nome completo').fill('Pessoa de Teste');
  await form.getByLabel('E-mail').fill('compra@example.com');
  await form.getByLabel('CPF ou CNPJ').fill('529.982.247-25');
  await form.locator('[name=aceite]').check();
  await form.getByRole('button', { name: 'Gerar cobrança' }).click();
  await page.locator('[data-pix]:not([hidden])').waitFor();
  assert.equal(await page.locator('[data-pix-code]').inputValue(), '000201PIX');
}

describe('loja no navegador', { concurrency: 4 }, () => {
  it('menu, radar e registro: cada link abre a página certa e volta', async t => {
    const { origin, page, errors, foto } = await abrir(t);
    await page.goto(origin); await semMedicao(page);
    const menu = page.getByRole('navigation', { name: 'Principal' });
    for (const [nome, caminho] of [['Radar', '/radar/'], ['Registro', '/registro/'], ['Projetos', '/projetos/'], ['Como funciona', '/como-funciona/'], ['Recursos', '/recursos/']]) {
      await menu.getByRole('link', { name: nome, exact: true }).click();
      await page.waitForURL(origin + caminho);
      assert.equal(await page.locator('h1').count(), 1);
      await semEstouro(page);
    }
    await menu.getByRole('link', { name: 'Cursos', exact: true }).click();
    await page.waitForURL(`${origin}/#cursos`);
    assert.ok(await page.locator('#cursos').isVisible());

    await menu.getByRole('link', { name: 'Radar', exact: true }).click();
    await page.locator('[data-filter=testar]').click();
    const visiveis = page.locator('[data-radar-list] > *:visible');
    assert.equal(await visiveis.count(), 2);
    await foto('radar');
    await page.locator('[data-radar-list] a[href="/radar/agentes-memoria-verificavel/"]').first().click();
    await page.waitForURL('**/radar/agentes-memoria-verificavel/');
    await page.locator('main a[href^="/registro/agentes-sabem-parar"]').first().click();
    await page.waitForURL('**/registro/agentes-sabem-parar/');
    await foto('registro');
    await page.locator('main a[href^="/radar/coding-com-gates"]').first().click();
    await page.waitForURL('**/radar/coding-com-gates/');
    assert.deepEqual(errors, []);
  });

  it('curso em pré-venda: da home ao Pix pago e à área do cliente', async t => {
    const { origin, page, errors, asaas, foto, browser } = await abrir(t);
    // A home sorteia a versão; na 2, o link deste curso fica na aba fechada.
    await page.goto(`${origin}/?versao=1`); await semMedicao(page);
    await page.locator('main a[href="/recursos/curso-ia-para-negocios/"]:visible').first().click();
    await page.waitForURL('**/recursos/curso-ia-para-negocios/');
    assert.match(await page.locator('.checkout-price').textContent(), /99,90/);
    await comprar(page);
    await foto('curso-pix');
    assert.equal(asaas.charges, 1);
    asaas.status = 'RECEIVED';
    await page.locator('[data-paid]:not([hidden])').waitFor({ timeout: 30000 });
    await legivel(page.getByRole('link', { name: 'Abrir na área do cliente' }));
    await page.getByRole('link', { name: 'Abrir na área do cliente' }).click();
    await page.locator('[data-state=lista]:not([hidden])').waitFor();
    assert.match(await page.locator('[data-state=lista]').textContent(), /IA para negócios/);
    assert.match(await page.locator('[data-state=lista]').textContent(), /11\/01\/2027|11 de janeiro/);
    await foto('area-curso');

    const link = asaas.mails[0].data.link;
    const outro = await (await browser.newContext()).newPage();
    await outro.goto(link);
    await outro.locator('[data-state=lista]:not([hidden])').waitFor();
    assert.match(await outro.locator('[data-state=lista]').textContent(), /IA para negócios/);
    assert.deepEqual(errors, []);
  });

  it('kit pago no celular: menu, compra, prompt e arquivo liberados', async t => {
    const { origin, page, errors, asaas, foto } = await abrir(t, { viewport: { width: 390, height: 844 } });
    await page.goto(origin); await semMedicao(page);
    await page.getByLabel('Abrir menu').click();
    await page.getByRole('navigation', { name: 'Menu móvel' }).getByRole('link', { name: 'Recursos' }).click();
    await page.waitForURL('**/recursos/'); await semEstouro(page);
    await page.locator('main a[href="/recursos/kit-teste/"]').first().click();
    await page.waitForURL('**/recursos/kit-teste/');
    await comprar(page); await semEstouro(page);
    asaas.status = 'RECEIVED';
    await page.locator('[data-paid]:not([hidden])').waitFor({ timeout: 30000 });
    await page.getByRole('link', { name: 'Abrir na área do cliente' }).click();
    await page.getByRole('tab', { name: 'Arquivos' }).click();
    const [arquivo] = await Promise.all([page.waitForEvent('download'), page.locator('.arquivo-list a').first().click()]);
    assert.equal(await readFile(await arquivo.path(), 'utf8'), 'ZIPDATA');
    await semEstouro(page); await foto('area-kit-390');
    assert.deepEqual(errors, []);
  });

  it('venda fechada: o público não vê o formulário; quem entra na administração compra', async t => {
    const { browser, origin, page, errors, asaas, foto } = await abrir(t, { viewport: { width: 390, height: 844 }, env: { VENDA_PARA: 'equipe' } });
    const curso = `${origin}/recursos/curso-ia-para-devs/`;
    await page.goto(curso); await semMedicao(page);
    await page.getByText('Compra ainda não aberta').waitFor();
    assert.equal(await page.locator('[data-checkout-form]').count(), 0);
    await fetch(`${origin}/api/admin/sessao/link`, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'chefe@example.com' }) });
    const [entrada] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/admin/sessao/entrar')), page.goto(asaas.mails.at(-1).data.link)]);
    assert.equal(entrada.status(), 200);
    await page.goto(curso);
    await page.getByText('Venda fechada ao público').waitFor(); await semEstouro(page); await foto('curso-venda-equipe-390');
    await comprar(page);
    const outra = await (await browser.newContext()).newPage(); await outra.goto(curso);
    assert.equal(await outra.locator('[data-checkout-form]').count(), 0);
    assert.deepEqual(errors, []);
  });

  it('pelo rogpay: só o Pix liberado aparece, paga uma vez e libera o curso', async t => {
    const conta = { product_ref: 'rogplabs', environment: 'sandbox', account_ref: 'conta-teste' };
    const pay = { origem: 'http://127.0.0.1:3100', emissoes: 0, estado: 'pending', sequencia: 0 };
    const cobranca = () => ({ charge_id: 'chg_e2e', order_id: pay.pedido, account_ref: conta.account_ref, amount_cents: 9990, currency: 'BRL', status: pay.estado, sequence: pay.sequencia,
      pix: { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: '2030-01-01T00:00:00Z' } });
    const { origin, page, errors, asaas, foto } = await abrir(t, {
      viewport: { width: 390, height: 844 },
      env: {
        ASAAS_API_KEY: '', PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: pay.origem, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: 'p'.repeat(40),
        PAYMENTS_EXPECTED_PRODUCT_REF: conta.product_ref, PAYMENTS_EXPECTED_ENVIRONMENT: conta.environment, PAYMENTS_EXPECTED_ACCOUNT_REF: conta.account_ref,
      },
      async handle(url, init) {
        if (!url.startsWith(`${pay.origem}/`)) return null;
        if (url.endsWith('/v1/account')) return Response.json({ ...conta, available: true, allowed_methods: ['pix'] });
        if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: conta.account_ref, status: 'linked' }, { status: 201 });
        if (init.method === 'POST') { pay.emissoes++; ({ order_id: pay.pedido, due_date: pay.vencimento } = JSON.parse(init.body)); return Response.json(cobranca(), { status: 201 }); }
        return Response.json(cobranca());
      },
    });
    await page.goto(`${origin}/recursos/curso-ia-para-devs/`); await semMedicao(page);
    assert.deepEqual(await page.locator('[name=metodo]').evaluateAll(els => els.map(el => el.value)), ['pix']);
    await comprar(page); await semEstouro(page); await foto('curso-pay-pix-390');
    const vencimento = `Vence em ${pay.vencimento.split('-').reverse().join('/')}`;
    assert.equal(await page.locator('[data-pix-vence]').textContent(), vencimento);
    assert.doesNotMatch(await page.locator('[data-pix]').textContent(), /2030|Válido até/);
    await page.reload();
    await page.locator('[data-pix]:not([hidden])').waitFor();
    assert.equal(await page.locator('[data-pix-vence]').textContent(), vencimento);
    pay.estado = 'received'; pay.sequencia = 1;
    await page.locator('[data-paid]:not([hidden])').waitFor({ timeout: 30000 });
    await page.getByRole('link', { name: 'Abrir na área do cliente' }).click();
    await page.locator('[data-state=lista]:not([hidden])').waitFor();
    assert.match(await page.locator('[data-state=lista]').textContent(), /IA para devs/i);
    assert.equal(pay.emissoes, 1);
    assert.equal(asaas.charges, 0);
    assert.deepEqual(errors, []);
  });

  it('com o limite do Pay atingido: reenvia sozinho, mantém o QR Code e gera uma cobrança só', async t => {
    const conta = { product_ref: 'rogplabs', environment: 'sandbox', account_ref: 'conta-teste' };
    const pay = { origem: 'http://127.0.0.1:3100', envios: [], recusar: 'emissao', recusas: 0, estado: 'pending', sequencia: 0 };
    const cobranca = () => ({ charge_id: 'chg_limite', order_id: pay.pedido, account_ref: conta.account_ref, amount_cents: 9990, currency: 'BRL', status: pay.estado, sequence: pay.sequencia,
      pix: { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: '2030-01-01T00:00:00Z' } });
    const recusa = () => { pay.recusas++; return Response.json({ code: 'rate_limited', retryable: true }, { status: 429, headers: { 'retry-after': '2' } }); };
    const { origin, page, errors, foto } = await abrir(t, {
      viewport: { width: 390, height: 844 },
      env: {
        ASAAS_API_KEY: '', PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: pay.origem, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: 'p'.repeat(40),
        PAYMENTS_EXPECTED_PRODUCT_REF: conta.product_ref, PAYMENTS_EXPECTED_ENVIRONMENT: conta.environment, PAYMENTS_EXPECTED_ACCOUNT_REF: conta.account_ref,
      },
      async handle(url, init) {
        if (!url.startsWith(`${pay.origem}/`)) return null;
        if (url.endsWith('/v1/account')) return Response.json({ ...conta, available: true, allowed_methods: ['pix'] });
        if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: conta.account_ref, status: 'linked' });
        if (init.method === 'POST') {
          pay.envios.push(init.headers['idempotency-key'] + init.body);
          if (pay.recusar === 'emissao') return recusa();
          pay.pedido = JSON.parse(init.body).order_id;
          return Response.json(cobranca(), { status: 201 });
        }
        return pay.recusar === 'consulta' ? recusa() : Response.json(cobranca());
      },
    });
    await page.addInitScript(() => { Math.random = () => 0; }); // sem o atraso sorteado
    await page.goto(`${origin}/recursos/curso-ia-para-devs/`); await semMedicao(page);
    const form = page.locator('[data-checkout-form]');
    await form.getByLabel('Nome completo').fill('Pessoa de Teste');
    await form.getByLabel('E-mail').fill('limite@example.com');
    await form.getByLabel('CPF ou CNPJ').fill('529.982.247-25');
    await form.locator('[name=aceite]').check();
    await form.getByRole('button', { name: 'Gerar cobrança' }).click();
    const espera = form.getByRole('button', { name: 'Aguardando a vez…' });
    await espera.waitFor();
    assert.ok(await espera.isDisabled());
    assert.match(await form.locator('[data-checkout-message]').textContent(), /Nada foi cobrado/);
    await semEstouro(page); await foto('curso-limite-390');

    pay.recusar = 'consulta';
    const pix = page.locator('[data-pix]:not([hidden])');
    await pix.waitFor();
    while (pay.recusas < 3) { assert.ok(await pix.isVisible(), 'QR Code sumiu'); await page.waitForTimeout(100); }
    await page.waitForTimeout(300);
    assert.ok(await pix.isVisible(), 'QR Code sumiu');
    pay.recusar = ''; pay.estado = 'received'; pay.sequencia = 1;
    await page.locator('[data-paid]:not([hidden])').waitFor({ timeout: 30000 });
    assert.equal(pay.envios.length, 2);
    assert.equal(pay.envios[0], pay.envios[1]);
    assert.deepEqual(errors, []);
  });

  it('resposta perdida ao gerar a cobrança: a página confere, reenvia o mesmo pedido e mostra o Pix', async t => {
    const conta = { product_ref: 'rogplabs', environment: 'sandbox', account_ref: 'conta-teste' };
    const pay = { origem: 'http://127.0.0.1:3100', envios: [], provas: 0 };
    const { origin, page, errors } = await abrir(t, {
      viewport: { width: 390, height: 844 },
      env: {
        ASAAS_API_KEY: '', PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: pay.origem, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: 'p'.repeat(40),
        PAYMENTS_EXPECTED_PRODUCT_REF: conta.product_ref, PAYMENTS_EXPECTED_ENVIRONMENT: conta.environment, PAYMENTS_EXPECTED_ACCOUNT_REF: conta.account_ref,
      },
      async handle(url, init) {
        if (!url.startsWith(`${pay.origem}/`)) return null;
        if (url.endsWith('/v1/account')) return Response.json({ ...conta, available: true, allowed_methods: ['pix'] });
        if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: conta.account_ref, status: 'linked' });
        if (url.endsWith('/verify')) { pay.provas++; return Response.json({ code: 'not_found' }, { status: 404 }); }
        if (init.method === 'POST') {
          pay.envios.push(init.headers['idempotency-key'] + init.body);
          if (pay.envios.length === 1) throw new Error('resposta perdida');
        }
        return Response.json({ charge_id: 'chg_perdida', order_id: JSON.parse(pay.envios[0].slice(pay.envios[0].indexOf('{'))).order_id, account_ref: conta.account_ref, amount_cents: 9990, currency: 'BRL', status: 'pending', sequence: 0,
          pix: { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: '2030-01-01T00:00:00Z' } }, { status: init.method === 'POST' ? 201 : 200 });
      },
    });
    await page.goto(`${origin}/recursos/curso-ia-para-devs/`); await semMedicao(page);
    await comprar(page);
    assert.equal(pay.provas, 1);
    assert.equal(pay.envios.length, 2);
    assert.equal(pay.envios[0], pay.envios[1]);
    assert.deepEqual(errors, []);
  });

  it('502 do proxy depois de a cobrança nascer: o novo clique segue o mesmo pedido, com uma cobrança só', async t => {
    const conta = { product_ref: 'rogplabs', environment: 'sandbox', account_ref: 'conta-teste' };
    const pay = { origem: 'http://127.0.0.1:3100', cobrancas: [] };
    const { origin, page, app, errors } = await abrir(t, {
      viewport: { width: 390, height: 844 },
      env: {
        ASAAS_API_KEY: '', PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: pay.origem, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: 'p'.repeat(40),
        PAYMENTS_EXPECTED_PRODUCT_REF: conta.product_ref, PAYMENTS_EXPECTED_ENVIRONMENT: conta.environment, PAYMENTS_EXPECTED_ACCOUNT_REF: conta.account_ref,
      },
      async handle(url, init) {
        if (!url.startsWith(`${pay.origem}/`)) return null;
        if (url.endsWith('/v1/account')) return Response.json({ ...conta, available: true, allowed_methods: ['pix'] });
        if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: conta.account_ref, status: 'linked' });
        if (init.method === 'POST') pay.cobrancas.push(JSON.parse(init.body).order_id);
        return Response.json({ charge_id: 'chg_502', order_id: pay.cobrancas.at(-1), account_ref: conta.account_ref, amount_cents: 9990, currency: 'BRL', status: 'pending', sequence: 0,
          pix: { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: '2030-01-01T00:00:00Z' } }, { status: init.method === 'POST' ? 201 : 200 });
      },
    });
    // O pedido chega à loja e a cobrança nasce, mas o navegador só vê o erro.
    const chaves = [];
    const erros = [{ status: 502, contentType: 'text/plain', body: 'Bad Gateway' }, { status: 504, contentType: 'text/plain', body: 'Gateway Timeout' }, { status: 400, contentType: 'application/json', body: '{"error":"bad_request"}' }];
    await page.route('**/api/pedidos', async route => {
      chaves.push(route.request().headers()['x-idempotency-key']);
      const response = await route.fetch(), erro = erros[chaves.length - 1];
      return route.fulfill(erro ?? { response });
    });
    await page.goto(`${origin}/recursos/curso-ia-para-devs/`); await semMedicao(page);
    const form = page.locator('[data-checkout-form]');
    await form.getByLabel('Nome completo').fill('Pessoa de Teste');
    await form.getByLabel('E-mail').fill('gateway@example.com');
    await form.getByLabel('CPF ou CNPJ').fill('529.982.247-25');
    await form.locator('[name=aceite]').check();
    for (let i = 0; i < erros.length; i++) {
      await form.getByRole('button', { name: 'Gerar cobrança' }).click();
      await form.locator('[data-checkout-message]').filter({ hasText: 'Não recebemos a resposta' }).waitFor();
    }
    await form.getByRole('button', { name: 'Gerar cobrança' }).click();
    await page.locator('[data-pix]:not([hidden])').waitFor();
    assert.equal(await page.locator('[data-pix-code]').inputValue(), '000201PIX');
    assert.equal(chaves.length, 4);
    assert.equal(new Set(chaves).size, 1);
    assert.deepEqual(pay.cobrancas, [chaves[0]]);
    assert.equal((await app.storage.all('orders')).length, 1);
    assert.deepEqual(errors.filter(erro => !/^50[24] .*\/api\/pedidos$/.test(erro)), []);
  });

  it('sem Asaas, o curso mostra o preço e leva à fila, sem pedir dados de compra', async t => {
    const { origin, page, errors, foto } = await abrir(t, { viewport: { width: 390, height: 844 }, env: { ASAAS_API_KEY: '' } });
    await page.goto(`${origin}/recursos/curso-ia-para-devs/`); await semMedicao(page);
    assert.match(await page.locator('.checkout-price').textContent(), /99,90/);
    assert.equal(await page.locator('[data-checkout-form]').count(), 0);
    await semEstouro(page); await foto('curso-sem-cobranca-390');
    const entrar = page.getByRole('link', { name: 'Entrar na lista da pré-venda' });
    await legivel(entrar);
    await entrar.click();
    await page.waitForURL(`${origin}/#fila`);
    const fila = page.locator('[data-waitlist-form]');
    assert.ok(await fila.isVisible());
    assert.equal(await fila.locator('input[type=checkbox][name*=onsent]:checked').count(), 0);
    assert.deepEqual(errors, []);
  });

  it('na outra página inicial, as abas trocam de curso pelo teclado e levam à página do curso', async t => {
    const { origin, page, errors, foto } = await abrir(t);
    await page.goto(`${origin}/?versao=2`); await semMedicao(page);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.v), '2');
    await page.getByRole('tab', { name: /IA para devs/ }).focus();
    await page.keyboard.press('ArrowRight');
    const aba = page.getByRole('tab', { name: /IA para negócios/ });
    assert.equal(await aba.getAttribute('aria-selected'), 'true');
    await semEstouro(page); await foto('inicio-2');
    await page.locator('main a[href="/recursos/curso-ia-para-negocios/"]:visible').first().click();
    await page.waitForURL('**/recursos/curso-ia-para-negocios/');
    assert.deepEqual(errors, []);
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    it(`lista em ${viewport.width}px: o link vindo de outra página para no título e o resultado fica à vista`, async t => {
      const { origin, page, errors, foto } = await abrir(t, { viewport });
      await page.goto(`${origin}/contato/`); await semMedicao(page);
      await page.locator('main a[href="/#fila"]').click();
      await page.waitForURL(`${origin}/#fila`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(800);
      const titulo = await page.locator('#fila-title').boundingBox();
      assert.ok(titulo.y >= 0 && titulo.y < viewport.height / 3, `título da lista em y=${titulo.y}`);

      const fila = page.locator('[data-waitlist-form]');
      await fila.getByRole('button', { name: 'Entrar na lista' }).click();
      await page.locator('#fila-nome-erro').waitFor();
      await fila.getByLabel('Nome').fill('Pessoa de Teste');
      await fila.getByLabel('E-mail', { exact: true }).fill('fila@example.com');
      await fila.locator('[name=consentimentoEmail]').check();
      await fila.getByRole('button', { name: 'Entrar na lista' }).click();
      const resultado = page.locator('[data-waitlist-result]');
      await resultado.waitFor();
      await page.waitForTimeout(400);
      assert.ok(await resultado.evaluate(el => el === document.activeElement), 'foco fora do resultado');
      for (const parte of ['[data-fila-posicao]', '[data-fila-confirmacao]']) {
        const caixa = await resultado.locator(parte).boundingBox();
        assert.ok(caixa.y >= 0 && caixa.y + caixa.height <= viewport.height, `${parte} fora da tela em y=${caixa.y}`);
      }
      assert.match(await resultado.locator('[data-fila-confirmacao]').textContent(), /abra o e-mail/);
      await semEstouro(page); await foto(`lista-${viewport.width}`);
      assert.deepEqual(errors, []);
    });
  }

  it('telefone: máscara do Brasil, código colado troca o país, e apagar anda pela máscara', async t => {
    const { origin, page, errors, admin } = await abrir(t);
    await page.goto(`${origin}/#fila`); await semMedicao(page);
    const fila = page.locator('[data-waitlist-form]'), campo = fila.locator('[name=telefone]'), pais = fila.getByLabel('País do WhatsApp'), face = fila.locator('[data-telefone-pais]');
    const biblioteca = page.waitForResponse(r => /\/_astro\/.*\.js$/.test(r.url()));
    await campo.click(); await biblioteca;
    const digitar = async (texto, esperado) => { await campo.fill(''); await campo.pressSequentially(texto); await page.waitForFunction(([el, v]) => el.value === v, [await campo.elementHandle(), esperado]); };
    await digitar('21999998888', '(21) 99999-8888');
    await campo.fill(''); await campo.pressSequentially('123123123123123');
    assert.ok((await campo.inputValue()).replace(/\D/g, '').length <= 13, 'número maior que o do país');
    await campo.fill('+351912345678');
    assert.equal(await pais.inputValue(), 'PT'); assert.match(await face.textContent(), /\+351/);
    assert.equal((await campo.inputValue()).replace(/\D/g, ''), '912345678');
    await pais.selectOption('US'); await digitar('4155552671', '(415) 555-2671');
    await pais.selectOption('BR'); await digitar('2199', '(21) 99');
    for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace');
    assert.equal((await campo.inputValue()).replace(/\D/g, ''), '');
    await campo.fill('+351912345678');
    await fila.getByLabel('Nome').fill('Pessoa de Teste'); await fila.getByLabel('E-mail', { exact: true }).fill('fora@example.com');
    await fila.locator('[name=consentimentoWhatsapp]').check();
    await fila.getByRole('button', { name: 'Entrar na lista' }).click();
    await page.locator('[data-waitlist-result]').waitFor();
    const { inscricoes } = await (await admin('GET', '/fila')).json();
    assert.equal(inscricoes[0].telefone, '+351912345678');
    assert.deepEqual(errors, []);
  });

  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) it(`pedido de teste: escreve, cola links e envia sem sair do site em ${viewport.width}px`, async t => {
    const { origin, page, errors, admin, foto } = await abrir(t, { viewport });
    await page.goto(`${origin}/#pedidos`); await semMedicao(page);
    const form = page.locator('[data-request-form]'), link = form.getByLabel('Links de referência'), itens = form.locator('[data-links] li');
    await form.getByRole('button', { name: 'Enviar pedido' }).click();
    await page.locator('#pedido-pergunta-erro').waitFor();
    await form.getByLabel('O que você quer ver testado?').fill('Dá para fechar o caixa com um agente?');
    await link.fill('youtube.com/watch?v=abc https://exemplo.com/artigo'); await link.press('Enter');
    assert.equal(await itens.count(), 2);
    await link.fill('isto-nao-e-link'); await form.getByRole('button', { name: 'Adicionar' }).click();
    assert.match(await form.locator('[data-link-aviso]').textContent(), /não parece um link/);
    await link.fill(''); await form.getByRole('button', { name: /Remover exemplo.com/ }).click();
    assert.equal(await itens.count(), 1);
    await semEstouro(page); await foto(`pedido-${viewport.width}`);
    await form.getByRole('button', { name: 'Enviar pedido' }).click();
    await form.getByText(/Pedido recebido. Protocolo TESTE-/).waitFor();
    assert.equal(await itens.count(), 0);
    const { sugestoes } = await (await admin('GET', '/sugestoes')).json();
    assert.deepEqual(sugestoes.map(s => [s.pergunta, s.links]), [['Dá para fechar o caixa com um agente?', ['https://youtube.com/watch?v=abc']]]);
    assert.deepEqual(errors, []);
  });

  it('menu do celular fecha com Esc e com toque fora, e o tema escolhido continua na página seguinte', async t => {
    const { origin, page, errors } = await abrir(t, { viewport: { width: 390, height: 844 } });
    await page.goto(origin); await semMedicao(page);
    const botao = page.getByLabel('Abrir menu'), menu = page.getByRole('navigation', { name: 'Menu móvel' });
    const focado = () => botao.evaluate(el => el === document.activeElement);
    for (const fechar of [() => page.keyboard.press('Escape'), () => page.mouse.click(40, 700)]) {
      await botao.click(); await menu.waitFor();
      await fechar();
      await menu.waitFor({ state: 'hidden' });
      assert.ok(await focado(), 'o foco não voltou ao botão do menu');
    }
    const fundo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const claro = await fundo();
    assert.equal(claro, 'rgb(255, 255, 255)', 'a página não abriu no tema claro');
    await page.emulateMedia({ colorScheme: 'dark' });
    assert.equal(await fundo(), claro, 'o tema do aparelho mudou a página');
    await page.getByRole('button', { name: /Trocar entre tema/ }).click();
    const escuro = await fundo();
    assert.notEqual(escuro, claro);
    await page.goto(`${origin}/radar/`);
    assert.equal(await fundo(), escuro);
    assert.deepEqual(errors, []);
  });

  it('como funciona: os oito passos avançam e voltam', async t => {
    const { origin, page, errors } = await abrir(t);
    await page.goto(`${origin}/como-funciona/`); await semMedicao(page);
    const palco = page.locator('.passos-palco'), visivel = () => palco.locator('section:visible h3').textContent();
    const vistos = new Set([await visivel()]);
    for (let i = 1; i < 8; i++) { await page.getByRole('button', { name: 'Próximo passo' }).click(); vistos.add(await visivel()); }
    assert.equal(vistos.size, 8);
    await page.getByRole('button', { name: 'Voltar' }).click();
    assert.equal(await palco.locator('section:visible').count(), 1);
    assert.deepEqual(errors, []);
  });

  it('contato: aceita o WhatsApp com DDD e parênteses e mostra o erro ao lado do campo', async t => {
    const { origin, page, errors } = await abrir(t, { viewport: { width: 390, height: 844 } });
    await page.goto(`${origin}/contato/`); await semMedicao(page);
    const form = page.locator('[data-contact-form]'), telefone = form.locator('[name=whatsapp]'), enviar = form.getByRole('button', { name: 'Enviar contexto' });
    assert.deepEqual(await form.locator('.field').evaluateAll(els => els.map(el => getComputedStyle(el).borderLeftWidth).filter(w => w !== '0px')), [], 'campo marcado com erro antes do uso');
    await form.getByLabel('Nome').fill('Pessoa de Teste');
    await form.getByLabel('E-mail', { exact: true }).fill('contato@example.com');
    await telefone.fill('9000');
    await form.locator('[name=interest]').selectOption('partnership');
    await form.locator('[name=context]').fill('Quero entender como testar um agente.');
    await form.locator('[name=whatsappConsent]').check();
    await enviar.click();
    await page.locator('#contact-whatsapp-erro').waitFor();
    assert.ok(await telefone.evaluate(el => el === document.activeElement));
    await telefone.fill('(11) 90000-0000');
    await page.locator('#contact-whatsapp-erro').waitFor({ state: 'hidden' });
    const [pedido] = await Promise.all([page.waitForRequest('**/api/leads'), enviar.click()]);
    assert.equal(pedido.postDataJSON().whatsapp, '+5511900000000');
    await semEstouro(page);
    assert.deepEqual(errors, []);
  });

  it('sem compra, a área do cliente pede o link e não mostra conteúdo', async t => {
    const { origin, page } = await abrir(t);
    await page.goto(`${origin}/acesso/`);
    await page.locator('[data-state=entrar]:not([hidden])').waitFor();
    assert.ok(await page.locator('[data-state=lista]').isHidden());
    assert.equal((await page.request.get(`${origin}/api/acesso/arquivos/kit-teste/skill.zip`)).status(), 403);
  });
});
