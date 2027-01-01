// Peças comuns dos testes de navegador da loja: aplicação real com o build de dist/, navegador e rogpay falso.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { setup } from '../support.mjs';

const require = createRequire(process.env.TEST_TOOLS_PACKAGE || resolve('.launch-local/tools/package.json'));
const { chromium } = require('@playwright/test');
export const output = process.env.ARTIFACT_DIR || resolve('.launch-local/artifacts/e2e');
await mkdir(output, { recursive: true });

// QR Code legível com o texto "Teste da loja rogpLabs. Nao e uma cobranca.", para as capturas mostrarem a tela real.
export const QR = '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';

const freePort = () => new Promise(done => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });

export async function abrir(t, { viewport = { width: 1440, height: 900 }, env = {}, handle, contexto = {} } = {}) {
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
  const context = await browser.newContext({ viewport, timezoneId: 'America/Sao_Paulo', ...contexto });
  context.setDefaultTimeout(10000);
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (r.url().startsWith(origin) && r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
  const foto = nome => captura(page, nome);
  return { ...ctx, origin, browser, context, page, errors, foto };
}

// O exemplo de negócios também tem um botão Recusar; aqui vale o do aviso de medição.
export const semMedicao = page => page.locator('.measurement-notice').getByRole('button', { name: 'Recusar', exact: true }).click();
export const semEstouro = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `estouro horizontal em ${page.url()}`);

// Contraste do texto com o fundo do próprio botão (WCAG AA). Pega cor herdada que apaga o rótulo.
export async function legivel(locator) {
  const razao = await locator.evaluate(el => {
    const lum = cor => { const v = cor.match(/[\d.]+/g).slice(0, 3).map(x => { const c = x / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const { color, backgroundColor } = getComputedStyle(el);
    const [a, b] = [lum(color), lum(backgroundColor)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });
  assert.ok(razao >= 4.5, `texto do botão com contraste ${razao.toFixed(2)}`);
}

// rogpay falso: `estado`, `qr`, `documento` e `queda` mudam a resposta no meio do teste.
export function rogpayFalso(inicial = {}) {
  const conta = { product_ref: 'rogplabs', environment: 'sandbox', account_ref: 'conta-teste' };
  const origem = 'http://127.0.0.1:3100';
  const pay = { estado: 'pending', sequencia: 0, qr: true, documento: 'aceito', clientes: [], pedidos: [], ...inicial };
  const muda = estado => { pay.estado = estado; pay.sequencia++; };
  const cobranca = pedido => ({ charge_id: `chg_${pedido.order_id.slice(0, 8)}`, order_id: pedido.order_id, account_ref: conta.account_ref, amount_cents: pedido.amount_cents, currency: 'BRL', status: pay.estado, sequence: pay.sequencia,
    ...(pay.estado === 'refunded' && { refunded_amount_cents: pedido.amount_cents }),
    ...(pay.qr && { pix: { payload: '00020126580014br.gov.bcb.pix0136teste-da-loja-rogplabs5204000053039865405', encoded_image: QR, expires_at: '2030-01-01T00:00:00Z' } }) });
  return Object.assign(pay, {
    muda,
    env: { ASAAS_API_KEY: '', PAYMENTS_ENABLED: 'true', PAYMENTS_BASE_URL: origem, PAYMENTS_TOKEN: 'fixture', PAYMENTS_WEBHOOK_SECRET: 'p'.repeat(40),
      PAYMENTS_EXPECTED_PRODUCT_REF: conta.product_ref, PAYMENTS_EXPECTED_ENVIRONMENT: conta.environment, PAYMENTS_EXPECTED_ACCOUNT_REF: conta.account_ref },
    async handle(url, init) {
      if (!url.startsWith(`${origem}/`)) return null;
      if (url.endsWith('/v1/account')) return Response.json({ ...conta, available: true, allowed_methods: ['pix'] });
      if (init.method === 'PUT') {
        pay.clientes.push(JSON.parse(init.body));
        if (pay.documento !== 'aceito') return Response.json({ code: pay.documento, retryable: false }, { status: 422 });
        return Response.json({ customer_ref: url.split('/').at(-1), account_ref: conta.account_ref, status: 'linked' }, { status: 201 });
      }
      if (url.endsWith('/verify')) return Response.json({ code: 'not_found' }, { status: 404 });
      if (init.method === 'POST') { pay.pedidos.push(JSON.parse(init.body)); return Response.json(cobranca(pay.pedidos.at(-1)), { status: 201 }); }
      return Response.json(cobranca(pay.pedidos.find(p => url.endsWith(p.order_id))));
    },
  });
}

// Página inteira com as fotos carregadas. Rola até o fim antes, porque elas só carregam ao chegar perto.
export async function captura(page, nome) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
    scrollTo(0, 0);
    await Promise.all([...document.images].filter(i => i.checkVisibility() && !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r; })));
    await Promise.all([...document.images].filter(i => i.checkVisibility()).map(i => i.decode().catch(() => {})));
  });
  // Na página inteira, o que é fixo cairia no meio da imagem.
  await page.screenshot({ path: join(output, `${nome}.png`), fullPage: true, style: '.skip-link { display: none !important; } .compra-fixa { position: static !important; }' });
}

export async function preencher(page, { nome = 'Marina Teste', email = 'marina@example.com', doc = '52998224725' } = {}) {
  const form = page.locator('[data-checkout-form]');
  await form.getByLabel('Nome completo').fill(nome);
  await form.getByLabel('E-mail').fill(email);
  await form.getByLabel('CPF ou CNPJ', { exact: true }).fill(doc);
  await form.locator('[name=aceite]').check();
  return form.getByRole('button', { name: 'Gerar o Pix' });
}
