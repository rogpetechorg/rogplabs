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
  const context = await browser.newContext({ viewport });
  context.setDefaultTimeout(10000);
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (r.url().startsWith(origin) && r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
  const foto = nome => page.screenshot({ path: join(output, `${nome}.png`), fullPage: true });
  return { ...ctx, origin, browser, page, errors, foto };
}

const semMedicao = page => page.getByRole('button', { name: 'Recusar', exact: true }).click();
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
    for (const [nome, caminho] of [['Radar', '/radar/'], ['Registro', '/registro/'], ['Projetos', '/projetos/'], ['Recursos', '/recursos/']]) {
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
    await page.goto(origin); await semMedicao(page);
    await page.getByRole('tab', { name: /IA para negócios/ }).click();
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

  it('pelo ROGP Pay: só o Pix liberado aparece, paga uma vez e libera o curso', async t => {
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
        if (init.method === 'POST') { pay.emissoes++; pay.pedido = JSON.parse(init.body).order_id; return Response.json(cobranca(), { status: 201 }); }
        return Response.json(cobranca());
      },
    });
    await page.goto(`${origin}/recursos/curso-ia-para-devs/`); await semMedicao(page);
    assert.deepEqual(await page.locator('[name=metodo]').evaluateAll(els => els.map(el => el.value)), ['pix']);
    await comprar(page); await semEstouro(page); await foto('curso-pay-pix-390');
    await page.reload();
    await page.locator('[data-pix]:not([hidden])').waitFor();
    pay.estado = 'received'; pay.sequencia = 1;
    await page.locator('[data-paid]:not([hidden])').waitFor({ timeout: 30000 });
    await page.getByRole('link', { name: 'Abrir na área do cliente' }).click();
    await page.locator('[data-state=lista]:not([hidden])').waitFor();
    assert.match(await page.locator('[data-state=lista]').textContent(), /IA para devs/i);
    assert.equal(pay.emissoes, 1);
    assert.equal(asaas.charges, 0);
    assert.deepEqual(errors, []);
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

  it('sem compra, a área do cliente pede o link e não mostra conteúdo', async t => {
    const { origin, page } = await abrir(t);
    await page.goto(`${origin}/acesso/`);
    await page.locator('[data-state=entrar]:not([hidden])').waitFor();
    assert.ok(await page.locator('[data-state=lista]').isHidden());
    assert.equal((await page.request.get(`${origin}/api/acesso/arquivos/kit-teste/skill.zip`)).status(), 403);
  });
});
