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

// QR Code legível com o texto "Teste da loja rogpLabs. Nao e uma cobranca.", para as capturas mostrarem a tela real.
const QR = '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';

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
    // Versão fixa: `/` sorteia, e na versão 2 este link fica dentro de uma aba.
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
    const recusa = () => { pay.recusas++; return Response.json({ code: 'rate_limited', retryable: true }, { status: 429, headers: { 'retry-after': '4' } }); };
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
          if (pay.recusar === 'emissao') { pay.recusar = 'consulta'; return recusa(); } // recusa uma vez, por mais lenta que a máquina esteja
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

  // Cobrança Pix pendente que nasce sem o QR Code, como o rogpay devolve em casos raros.
  async function pixSemQr(t, { viewport = { width: 390, height: 844 } } = {}) {
    const conta = { product_ref: 'rogplabs', environment: 'sandbox', account_ref: 'conta-teste' };
    const pay = { origem: 'http://127.0.0.1:3100', pedidos: [], consultas: [], estado: 'pending', sequencia: 0, qr: false };
    const cobranca = () => ({ charge_id: 'chg_tardio', order_id: pay.pedidos[0], account_ref: conta.account_ref, amount_cents: 9990, currency: 'BRL', status: pay.estado, sequence: pay.sequencia,
      checkout_url: 'https://sandbox.asaas.com/i/chg_tardio', ...(pay.qr && { pix: { payload: '000201PIX', encoded_image: QR, expires_at: '2030-01-01T00:00:00Z' } }) });
    const loja = await abrir(t, {
      viewport,
      env: {
        ASAAS_API_KEY: '', PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: pay.origem, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: 'p'.repeat(40),
        PAYMENTS_EXPECTED_PRODUCT_REF: conta.product_ref, PAYMENTS_EXPECTED_ENVIRONMENT: conta.environment, PAYMENTS_EXPECTED_ACCOUNT_REF: conta.account_ref,
      },
      async handle(url, init) {
        if (!url.startsWith(`${pay.origem}/`)) return null;
        if (url.endsWith('/v1/account')) return Response.json({ ...conta, available: true, allowed_methods: ['pix'] });
        if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: conta.account_ref, status: 'linked' });
        if (init.method === 'POST') { pay.pedidos.push(JSON.parse(init.body).order_id); return Response.json(cobranca(), { status: 201 }); }
        pay.consultas.push(Date.now());
        return Response.json(cobranca());
      },
    });
    const { page, origin } = loja;
    await page.goto(`${origin}/recursos/curso-ia-para-devs/`); await semMedicao(page);
    const form = page.locator('[data-checkout-form]');
    await form.getByLabel('Nome completo').fill('Pessoa de Teste');
    await form.getByLabel('E-mail').fill('qr@example.com');
    await form.getByLabel('CPF ou CNPJ').fill('529.982.247-25');
    await form.locator('[name=aceite]').check();
    await form.getByRole('button', { name: 'Gerar cobrança' }).press('Enter');
    const gerando = page.locator('[data-gerando]:not([hidden])'), aviso = page.locator('[data-pagamento-aviso]');
    await gerando.waitFor();
    assert.match(await gerando.textContent(), /Estamos gerando o seu Pix/);
    assert.ok(await page.locator('[data-card]').isHidden(), 'a página do cartão apareceu no Pix');
    assert.ok(await page.locator('[data-gerando-ajuda]').isHidden());
    const umPedido = async () => {
      assert.equal(pay.pedidos.length, 1);
      assert.equal((await loja.app.storage.all('orders')).length, 1);
      assert.deepEqual(loja.errors, []);
    };
    return { ...loja, pay, gerando, aviso, form, umPedido, pix: page.locator('[data-pix]:not([hidden])') };
  }

  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    it(`Pix sem QR Code em ${viewport.width}px: mostra que está gerando e troca sozinho quando ele chega`, async t => {
      const { page, pay, gerando, aviso, pix, foto, umPedido } = await pixSemQr(t, { viewport });
      assert.ok(await gerando.evaluate(el => el === document.activeElement), 'foco perdido ao enviar pelo teclado');
      assert.match(await aviso.textContent(), /Estamos gerando o seu Pix/);
      const folga = await gerando.evaluate(el => {
        const { outlineOffset, outlineWidth } = getComputedStyle(el);
        const duvida = el.parentElement.querySelector(':scope > .checkout-hint');
        return duvida.getBoundingClientRect().top - el.getBoundingClientRect().bottom - parseFloat(outlineOffset) - parseFloat(outlineWidth);
      });
      assert.ok(folga >= 8, `contorno de foco a ${folga}px da dúvida`);
      // Na página inteira o link fixo aparece solto no meio; o que vale é a janela.
      const pular = page.locator('.skip-link');
      const pularNaJanela = () => pular.evaluate(el => el.getBoundingClientRect().bottom > 0);
      assert.equal(await pularNaJanela(), false, 'link de pular visível sem foco');
      await page.screenshot({ path: join(output, `pix-gerando-janela-${viewport.width}.png`) });
      await semEstouro(page); await foto(`pix-gerando-${viewport.width}`);
      await page.waitForTimeout(10000);
      assert.ok(await gerando.isVisible());
      const espacos = pay.consultas.slice(1).map((em, i) => em - pay.consultas[i]);
      assert.ok(espacos.length >= 1 && espacos.every(ms => ms >= 4900 && ms < 10000), `consultas a cada ${espacos} ms`);
      pay.qr = true;
      await pix.waitFor();
      assert.equal(await page.locator('[data-pix-code]').inputValue(), '000201PIX');
      assert.ok(await gerando.isHidden());
      assert.match(await aviso.textContent(), /QR Code do Pix está pronto/);
      assert.ok(await pix.evaluate(el => el === document.activeElement), 'foco perdido na troca');
      await page.keyboard.press('Tab');
      assert.ok(await page.locator('[data-pix-code]').evaluate(el => el === document.activeElement));
      await semEstouro(page); await foto(`pix-chegou-${viewport.width}`);
      await pular.focus();
      assert.equal(await pularNaJanela(), true, 'link de pular escondido com foco');
      await umPedido();
    });
  }

  it('Pix sem QR Code: recarregar no meio continua o mesmo pedido, e depois de 60 s avisa da demora com o WhatsApp', async t => {
    const { page, pay, gerando, aviso, pix, foto, umPedido } = await pixSemQr(t);
    const guardado = () => page.evaluate(() => JSON.parse(localStorage.getItem('rogplabs:pedido')));
    const { desde } = await guardado();
    // A primeira consulta depois de recarregar falha: o pedido guardado continua, sem formulário pronto para gerar outro.
    let falhas = 0;
    await page.route('**/api/pedidos/*', route => falhas++ ? route.continue() : route.abort());
    await page.reload();
    await gerando.waitFor();
    assert.equal((await guardado()).desde, desde);
    assert.ok(await page.evaluate(() => document.activeElement === document.body), 'recarregar puxou o foco');
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('rogplabs:pedido')); localStorage.setItem('rogplabs:pedido', JSON.stringify({ ...p, desde: p.desde - 61000 })); });
    await page.reload();
    await gerando.filter({ hasText: 'O seu Pix está demorando' }).waitFor();
    assert.match(await gerando.textContent(), /pedido está guardado e nada foi cobrado/);
    assert.match(await aviso.textContent(), /demorando/);
    assert.match(await gerando.getByRole('link', { name: 'Falar no WhatsApp' }).getAttribute('href'), /^https:\/\/wa\.me\//);
    await semEstouro(page); await foto('pix-demorando-390');
    pay.qr = true;
    await pix.waitFor();
    await umPedido();
  });

  it('Pix sem QR Code: pagamento confirmado antes de o QR Code aparecer libera o recurso', async t => {
    const { page, pay, gerando, aviso, umPedido } = await pixSemQr(t);
    pay.estado = 'received'; pay.sequencia = 1;
    await page.locator('[data-paid]:not([hidden])').waitFor();
    assert.ok(await gerando.isHidden());
    assert.equal(await aviso.textContent(), 'Pagamento confirmado');
    await umPedido();
  });

  for (const [estado, texto] of [['canceled', 'Esta cobrança foi cancelada e nada foi cobrado. Recarregue a página para gerar outra.'], ['overdue', 'Esta cobrança não está mais válida. Recarregue a página para gerar outra']]) {
    it(`cobrança ${estado} sem pagamento mostra o próprio texto`, async t => {
      const { page, pay, gerando, pix, umPedido } = await pixSemQr(t);
      pay.qr = estado === 'canceled';
      if (pay.qr) await pix.waitFor();
      pay.estado = estado; pay.sequencia = 1;
      if (pay.qr) await page.locator('[data-pix-status]').filter({ hasText: texto }).waitFor({ timeout: 20000 });
      else await gerando.filter({ hasText: 'Esta cobrança não está mais válida' }).waitFor();
      assert.equal((await page.locator('[data-pix-status]').textContent()).trim(), texto);
      await umPedido();
    });
  }

  it('Pix sem QR Code: em segundo plano com o relógio atrasado, voltar para a aba consulta na hora; movimento reduzido fica parado', async t => {
    const { page, pay, gerando, pix, umPedido } = await pixSemQr(t);
    const animacoes = () => gerando.evaluate(el => el.getAnimations({ subtree: true }).length);
    assert.equal(await animacoes(), 3);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await animacoes(), 0);
    // O navegador segura os temporizadores da aba escondida: os próximos só venceriam em dez minutos.
    await page.evaluate(() => {
      window.relogio = window.setTimeout; const real = window.setTimeout.bind(window);
      window.setTimeout = (fn, ms, ...args) => real(fn, ms >= 1000 ? 600000 : ms, ...args);
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.escondida });
      window.escondida = true;
    });
    await page.waitForTimeout(11000);
    const antes = pay.consultas.length;
    pay.qr = true;
    await page.waitForTimeout(1000);
    assert.equal(pay.consultas.length, antes);
    await page.evaluate(() => { window.escondida = false; window.setTimeout = window.relogio; document.dispatchEvent(new Event('visibilitychange')); });
    await pix.waitFor();
    await umPedido();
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
    assert.equal(pedido.postDataJSON().whatsapp, '(11) 90000-0000');
    await semEstouro(page);
    assert.deepEqual(errors, []);
  });

  it('produto de teste: 404 e fora da lista e do mapa para o público; a equipe compra em 390 e 1440; trocar o produto no formulário não funciona', async t => {
    const conta = { product_ref: 'rogplabs', environment: 'sandbox', account_ref: 'conta-teste' };
    const pay = { origem: 'http://127.0.0.1:3100', cobrancas: new Map(), marcas: [], fechado: false };
    const { browser, origin, page, errors, asaas, admin } = await abrir(t, {
      env: {
        ASAAS_API_KEY: '', PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: pay.origem, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: 'p'.repeat(40),
        PAYMENTS_EXPECTED_PRODUCT_REF: conta.product_ref, PAYMENTS_EXPECTED_ENVIRONMENT: conta.environment, PAYMENTS_EXPECTED_ACCOUNT_REF: conta.account_ref,
      },
      async handle(url, init) {
        if (!url.startsWith(`${pay.origem}/`)) return null;
        if (url.endsWith('/v1/account')) return Response.json({ ...conta, available: true, allowed_methods: ['pix'] });
        if (init.method === 'PUT') return Response.json({ customer_ref: url.split('/').at(-1), account_ref: conta.account_ref, status: 'linked' });
        if (init.method === 'POST') {
          const { order_id, amount_cents, test } = JSON.parse(init.body);
          pay.marcas.push(test);
          if (pay.fechado) return Response.json({ code: 'test_window_closed', retryable: false }, { status: 409 });
          pay.cobrancas.set(order_id, { charge_id: `chg_${pay.cobrancas.size}`, order_id, amount_cents, account_ref: conta.account_ref, currency: 'BRL', status: 'pending', sequence: 0,
            pix: { payload: '000201PIX', encoded_image: 'iVBORw==', expires_at: '2030-01-01T00:00:00Z' } });
          return Response.json(pay.cobrancas.get(order_id), { status: 201 });
        }
        return Response.json(pay.cobrancas.get(url.split('/').at(-1)));
      },
    });
    const { produtos: [teste] } = JSON.parse(await readFile('db/seeds/produto-teste.json', 'utf8'));
    assert.equal((await admin('POST', '/produtos/importar', { produtos: [teste] })).status, 200);
    assert.equal((await admin('POST', `/produtos/${teste.id}/publicar`)).status, 200);
    const endereco = `${origin}/recursos/${teste.id}/`;

    // Público, com a venda aberta: igual a um produto que não existe.
    const [oculto, inexistente] = [await page.request.get(endereco), await page.request.get(`${origin}/recursos/nao-existe/`)];
    assert.deepEqual([oculto.status(), await oculto.text()], [404, await inexistente.text()]);
    for (const caminho of ['/', '/?versao=2', '/recursos/', '/sitemap.xml', '/llms.txt', '/api/produtos']) assert.doesNotMatch(await (await page.request.get(origin + caminho)).text(), new RegExp(`${teste.id}|${teste.titulo}`), caminho);
    await page.goto(`${origin}/recursos/curso-ia-para-devs/`); await semMedicao(page);
    await page.locator('[data-checkout-form]').evaluate((form, id) => { form.dataset.produto = id; }, teste.id);
    await page.route('**/api/pedidos', route => route.continue({ postData: JSON.stringify({ ...route.request().postDataJSON(), produto: teste.id, preco: 1 }) }));
    const form = page.locator('[data-checkout-form]');
    await form.getByLabel('Nome completo').fill('Pessoa de Teste');
    await form.getByLabel('E-mail').fill('comum@example.com');
    await form.getByLabel('CPF ou CNPJ').fill('529.982.247-25');
    await form.locator('[name=aceite]').check();
    await form.getByRole('button', { name: 'Gerar cobrança' }).click();
    await form.locator('[data-checkout-message]').filter({ hasText: 'não está disponível' }).waitFor();
    assert.equal(pay.cobrancas.size, 0);

    await fetch(`${origin}/api/admin/sessao/link`, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email: 'chefe@example.com' }) });
    const equipe = await browser.newContext(), entrada = await equipe.newPage();
    await Promise.all([entrada.waitForResponse(r => r.url().endsWith('/api/admin/sessao/entrar')), entrada.goto(asaas.mails.at(-1).data.link)]);
    for (const [i, width] of [390, 1440].entries()) {
      const tela = await equipe.newPage(); await tela.setViewportSize({ width, height: 900 });
      await tela.goto(endereco);
      if (!i) await semMedicao(tela);
      await tela.evaluate(() => localStorage.removeItem('rogplabs:pedido')); await tela.reload();
      await tela.getByText('Produto de teste da equipe').waitFor();
      assert.match(await tela.locator('meta[name=robots]').getAttribute('content'), /noindex/);
      await semEstouro(tela);
      await tela.screenshot({ path: join(output, `produto-teste-${width}.png`), fullPage: true });
      if (!i) {
        pay.fechado = true;
        const compra = tela.locator('[data-checkout-form]');
        await compra.getByLabel('Nome completo').fill('Pessoa de Teste');
        await compra.getByLabel('E-mail').fill('compra@example.com');
        await compra.getByLabel('CPF ou CNPJ').fill('529.982.247-25');
        await compra.locator('[name=aceite]').check();
        await compra.getByRole('button', { name: 'Gerar cobrança' }).click();
        await compra.locator('[data-checkout-message]').filter({ hasText: 'O teste está fechado agora' }).waitFor();
        await semEstouro(tela); await tela.screenshot({ path: join(output, 'produto-teste-fechado-390.png'), fullPage: true });
        pay.fechado = false;
        await tela.reload();
      }
      await comprar(tela);
      assert.equal([...pay.cobrancas.values()].at(-1).amount_cents, teste.preco);
      await tela.close();
    }
    assert.equal(pay.cobrancas.size, 2);
    assert.deepEqual(pay.marcas, [true, true, true]);
    // A lista e o mapa não mostram o teste nem para a equipe.
    for (const caminho of ['/recursos/', '/sitemap.xml']) assert.doesNotMatch(await (await equipe.request.get(origin + caminho)).text(), new RegExp(teste.id));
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
