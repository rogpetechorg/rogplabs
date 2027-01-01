// Página inicial em duas versões, administração e compra repetida, no navegador e com o build de dist/.
// Uso: igual ao de test/system/loja.mjs (pnpm test:e2e roda os dois).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { it } from 'node:test';
import { setup } from '../support.mjs';

const require = createRequire(process.env.TEST_TOOLS_PACKAGE || resolve('.launch-local/tools/package.json'));
const { chromium } = require('@playwright/test');
const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const freePort = () => new Promise(done => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => done(port)); }); });

async function abrir(t) {
  const root = resolve('dist');
  const port = await freePort(), origin = `http://127.0.0.1:${port}`;
  const lab = await setup({ root, port, env: { PUBLIC_ORIGIN: origin } });
  t.after(lab.close);
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--disable-dev-shm-usage', '--no-sandbox'] });
  t.after(() => browser.close());
  const errors = [];
  const visitante = async () => {
    const context = await browser.newContext({ userAgent: CHROME }); context.setDefaultTimeout(10000);
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message)); page.on('dialog', dialog => dialog.accept());
    return { context, page };
  };
  const linhas = async () => (await (await lab.admin('GET', '/versoes')).json()).versoes;
  const total = async campo => (await linhas()).reduce((sum, item) => sum + item[campo], 0);
  return { ...lab, origin, errors, visitante, linhas, total };
}
const espera = async (check, message) => { for (let i = 0; i < 100; i++) { if (await check()) return; await new Promise(done => setTimeout(done, 50)); } assert.fail(message); };
// O envio com keepalive pode deixar o "networkidle" do Playwright esperando à toa: olha os eventos gravados até pararem.
const eventos = async lab => { let last = -1; for (;;) { const { length } = await lab.app.storage.all('events'); if (length === last) return length; last = length; await new Promise(done => setTimeout(done, 700)); } };
// A resposta de salvar fica junto do botão, inteira na tela, com o foco e numa região que o leitor de tela anuncia. O aviso do topo se cala.
async function respondeu(page, texto, erro) {
  await page.waitForFunction(esperado => document.querySelector('[data-salvar-resposta]').textContent.includes(esperado), texto);
  const r = await page.locator('[data-salvar-resposta]').evaluate(el => { const a = el.getBoundingClientRect(), b = document.querySelector('[data-salvar]').getBoundingClientRect(); return { foco: document.activeElement === el, papel: el.getAttribute('role'), inteira: a.top >= 0 && a.bottom <= innerHeight && a.left >= 0 && a.right <= innerWidth, perto: a.top - b.bottom < 40, erro: el.classList.contains('erro'), topo: document.querySelector('[data-status]').textContent }; });
  assert.deepEqual(r, { foco: true, papel: 'status', inteira: true, perto: true, erro: erro ?? r.erro, topo: '' }, texto);
}
const medida = async context => (await context.cookies()).find(item => item.name === 'rogplabs_medida')?.value;
async function inscrever(page, email) {
  const form = page.locator('[data-waitlist-form]');
  await form.locator('[name=nome]').fill('Pessoa Teste'); await form.locator('[name=email]').fill(email); await form.locator('[name=consentimentoEmail]').check();
  await form.locator('button[type=submit]').click(); await page.locator('[data-waitlist-result]').waitFor();
}

it('visita conta depois do aceite, uma vez por navegador, e a recusa tira a inscrição da conta', async t => {
  const lab = await abrir(t);
  const { context, page } = await lab.visitante();
  await page.goto(lab.origin); assert.equal(await medida(context), undefined); assert.equal(await lab.total('visitas'), 0);
  const version = await page.evaluate(() => document.documentElement.dataset.v);
  // Duas abas abertas: o aceite numa delas vale nas duas e conta uma visita só.
  const other = await context.newPage(); await other.goto(lab.origin);
  await page.getByRole('button', { name: 'Aceitar medição', exact: true }).click();
  const abertas = async quantas => espera(async () => (await lab.app.storage.all('events')).filter(event => event.name === 'landing_view').length === quantas, `${quantas} eventos landing_view`);
  await abertas(2);
  await espera(async () => await medida(context) === version, 'cookie da visita contada');
  await page.reload(); await abertas(3);
  assert.equal(await lab.total('visitas'), 1);
  assert.ok((await lab.app.storage.all('events')).filter(event => event.path === '/').every(event => event.properties.version === version));
  await page.getByRole('button', { name: 'Preferências de medição', exact: true }).click(); await page.locator('[data-measure-refuse]').click();
  assert.equal(await medida(context), `${version}-pausada`);
  await inscrever(page, 'recusou@example.com'); assert.equal(await lab.total('inscricoes'), 0);
  const second = await lab.visitante(); await second.page.goto(lab.origin);
  await second.page.getByRole('button', { name: 'Aceitar medição', exact: true }).click();
  await espera(async () => await medida(second.context), 'segunda visita contada');
  await inscrever(second.page, 'aceitou@example.com');
  assert.equal(await lab.total('inscricoes'), 1); assert.equal(await lab.total('visitas'), 2);
  assert.deepEqual(lab.errors, []);
});

it('conferência não mede nada, nem na inscrição feita depois de navegar na mesma aba', async t => {
  const lab = await abrir(t);
  const { context, page } = await lab.visitante();
  await page.goto(lab.origin); await page.getByRole('button', { name: 'Aceitar medição', exact: true }).click();
  await espera(async () => await medida(context), 'visita contada antes da conferência');
  await page.close();
  await espera(async () => (await lab.app.storage.all('events')).some(event => event.name === 'page_exit'), 'saída da primeira aba');
  const before = await eventos(lab);
  const preview = await context.newPage();
  await preview.goto(`${lab.origin}/?versao=2`); assert.equal(await preview.evaluate(() => document.documentElement.dataset.v), '2');
  await preview.goto(lab.origin); await inscrever(preview, 'conferencia@example.com');
  assert.equal(await lab.total('inscricoes'), 0); assert.equal(await lab.total('visitas'), 1);
  assert.equal(await eventos(lab) - before, 1, 'só o evento do servidor, sem versão');
  assert.deepEqual(lab.errors, []);
});

it('administração: quadro das versões, ações de produto e chave avisam e atualizam a tabela', async t => {
  const lab = await abrir(t);
  const { page } = await lab.visitante();
  await page.goto(`${lab.origin}/admin/`); await page.locator('#adm-email').fill('chefe@example.com'); await page.getByRole('button', { name: 'Enviar link' }).click();
  await espera(() => lab.asaas.mails.length, 'link de administração'); await page.goto(lab.asaas.mails[0].data.link);
  const status = page.locator('[data-status]'), says = text => page.waitForFunction(expected => document.querySelector('[data-status]').textContent.includes(expected), text);
  await page.getByRole('heading', { name: 'Página inicial: qual versão vai melhor' }).waitFor();
  assert.match(await page.locator('[data-versoes-conclusao]').textContent(), /Ainda não dá para saber/);
  await page.getByRole('button', { name: 'Usar só a versão 2' }).click(); await says('Já está valendo');
  assert.equal(await page.locator('[data-usar="2"]').getAttribute('aria-pressed'), 'true'); assert.match(await page.locator('[data-versoes-situacao]').textContent(), /Todo mundo vê a versão 2/);
  if (process.env.ARTIFACT_DIR) await page.screenshot({ path: join(process.env.ARTIFACT_DIR, 'admin-versoes.png'), fullPage: true });

  await page.getByRole('button', { name: 'Produtos', exact: true }).click();
  const row = page.locator('[data-produtos] tr', { hasText: 'Kit de teste' }).first(), state = async expected => assert.equal(await row.locator('td').nth(4).textContent(), expected);
  await row.getByRole('button', { name: 'Arquivar' }).click(); await says('Arquivado: kit-teste'); await state('arquivado');
  await row.getByRole('button', { name: 'Despublicar' }).click(); await says('Voltou a rascunho: kit-teste'); await state('rascunho');
  await row.getByRole('button', { name: 'Publicar' }).click(); await says('Publicado: kit-teste'); await state('publicado');
  await row.getByRole('button', { name: 'Editar' }).click(); await says('Editando kit-teste');
  const editor = page.locator('[data-editor]'), rename = async id => editor.fill(JSON.stringify({ ...JSON.parse(await editor.inputValue()), id }));
  await rename('kit-copia'); await page.getByRole('button', { name: 'Salvar produto' }).click(); await respondeu(page, 'Salvo: kit-copia, versão 1');
  await rename('aula-livre'); await page.getByRole('button', { name: 'Salvar produto' }).click(); await respondeu(page, 'Já existe um produto com o id aula-livre');
  assert.equal((await (await lab.admin('GET', '/produtos/aula-livre')).json()).titulo, 'Aula livre');
  await page.locator('[data-produtos] tr', { hasText: 'kit-copia' }).getByRole('button', { name: 'Apagar' }).click(); await says('Apagado: kit-copia');
  assert.equal(await page.locator('[data-produtos] tr', { hasText: 'kit-copia' }).count(), 0);

  await page.getByRole('button', { name: 'Chaves de API' }).click(); await page.locator('[data-chave-form] [name=nome]').fill('agente'); await page.getByRole('button', { name: 'Criar chave' }).click(); await says('Chave criada');
  await page.locator('[data-chaves] tr', { hasText: 'agente' }).getByRole('button', { name: 'Revogar' }).click(); await says('Chave revogada: agente');
  assert.match(await page.locator('[data-chaves] tr', { hasText: 'agente' }).textContent(), /revogada/); assert.equal(await status.evaluate(el => el.classList.contains('erro')), false);
  assert.deepEqual(lab.errors, []);
});

it('painel: a segunda turma é recusada com a saída escrita na tela, e o adiamento confirmado aparece na auditoria', async t => {
  const lab = await abrir(t), dia = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10), id = 'curso-turma', de = dia(-4), para = dia(7);
  assert.equal((await lab.admin('PUT', `/produtos/${id}`, { id, tipo: 'curso', titulo: 'Curso com turma', resumo: 'Curso com turma para o teste', preco: 9990, prevenda: { inicio: de } })).status, 201);
  await lab.app.storage.create('orders', { id: randomUUID(), estado: 'pago', valor: 9990, produto: id, email: 'cliente@example.com', createdAt: new Date().toISOString(), paidAt: new Date().toISOString(), desistencia: { dias: 30, inicio: de } });
  const { page } = await lab.visitante(); await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${lab.origin}/admin/`); await page.locator('#adm-email').fill('chefe@example.com'); await page.getByRole('button', { name: 'Enviar link' }).click();
  await espera(() => lab.asaas.mails.length, 'link de administração'); await page.goto(lab.asaas.mails[0].data.link);
  const says = text => page.waitForFunction(expected => document.querySelector('[data-status]').textContent.includes(expected), text);
  await page.getByRole('button', { name: 'Produtos', exact: true }).click(); await page.locator('[data-produtos] tr', { hasText: id }).getByRole('button', { name: 'Editar' }).click(); await says(`Editando ${id}`);
  const editor = page.locator('[data-editor]'), salvar = async extra => { await editor.fill(JSON.stringify({ ...JSON.parse(await editor.inputValue()), ...extra }, null, 2)); await page.getByRole('button', { name: 'Salvar produto' }).click(); };
  await salvar({ prevenda: { inicio: para } }); await respondeu(page, 'Turma nova é produto novo', true); await respondeu(page, `"confirmarAdiamento": "${para}"`, true);
  if (process.env.ARTIFACT_DIR) await page.screenshot({ path: join(process.env.ARTIFACT_DIR, 'admin-segunda-turma-390.png') });
  await salvar({ confirmarAdiamento: para }); await respondeu(page, `Salvo: ${id}, versão 2`, false);
  await editor.fill('{'); await page.getByRole('button', { name: 'Salvar produto' }).click(); await respondeu(page, 'JSON inválido no editor', true);
  await page.locator('[data-produtos] tr', { hasText: id }).getByRole('button', { name: 'Editar' }).click(); await says(`Editando ${id}`); assert.equal(await page.locator('[data-salvar-resposta]').textContent(), '');
  await page.getByRole('button', { name: 'Auditoria' }).click(); await page.locator('[data-auditoria] tr', { hasText: 'produto.adiar_turma' }).waitFor();
  assert.deepEqual(lab.errors, []);
});

it('quem já pagou neste navegador vai para a área do cliente em vez do formulário, e ainda pode comprar de novo', async t => {
  const lab = await abrir(t);
  const { context, page } = await lab.visitante(); const url = `${lab.origin}/recursos/kit-teste/comprar/`;
  await page.goto(url); const form = page.locator('[data-checkout-form]');
  await form.locator('[name=nome]').fill('Ana Teste'); await form.locator('[name=email]').fill('ana@example.com'); await form.locator('[name=cpfCnpj]').fill('52998224725');
  await form.locator('[name=metodo][value=pix]').check({ force: true }); await form.locator('[name=aceite]').check(); await form.locator('button[type=submit]').click();
  await page.locator('[data-pix]').waitFor(); lab.asaas.status = 'RECEIVED';
  await page.locator('[data-paid]').getByText('Pagamento confirmado').waitFor({ timeout: 20000 });
  await page.goto(url); await page.getByText('Você já comprou este recurso').waitFor(); assert.equal(await form.isHidden(), true);
  const saved = await page.evaluate(() => JSON.stringify(localStorage)); assert.match(saved, /comprados.*kit-teste/); assert.doesNotMatch(saved, /segredo|ana@/);
  await page.getByRole('button', { name: 'Comprar para outra pessoa' }).click(); assert.equal(await form.isVisible(), true); assert.equal(await page.locator('[data-paid]').isHidden(), true);
  const stranger = await lab.visitante(); await stranger.page.goto(url); assert.equal(await stranger.page.locator('[data-checkout-form]').isVisible(), true);
  await context.close(); assert.deepEqual(lab.errors, []);
});
