// Área do cliente em 390 e 1440 px: entrada, painel, guia, aula, recibo, devolução e os desvios. As capturas saem em ARTIFACT_DIR.
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { signer } from '../../lib/tokens.mjs';
import { abrir, captura, output, preencher, rogpayFalso, semEstouro, semMedicao } from './apoio.mjs';

const larguras = [[390, 844], [1440, 900]];
const curso = 'curso-ia-para-devs', email = 'marina@example.com';
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(Date.now());
const mais = (dia, dias) => new Date(Date.parse(dia) + dias * 86400000).toISOString().slice(0, 10);

function instrumentar(page, w) {
  return async (nome, base = page) => {
    await semEstouro(base); assert.equal(await base.locator('h1:visible').count(), 1, nome);
    await captura(base, `area-${nome}-${w}`);
  };
}

// Conta com compras gravadas direto no banco: a compra em si é provada na jornada e em compra.mjs.
async function conta(t, w, h, { compras = [{}], guia = true, contexto = {}, inicio = mais(hoje(), 12), conteudo } = {}) {
  const s = await abrir(t, { viewport: { width: w, height: h }, contexto });
  const { versao, criadoEm, atualizadoEm, publicadoEm, estado, arquivosEnviados, ...produto } = await (await s.admin('GET', `/produtos/${curso}`)).json();
  assert.equal((await s.admin('PUT', `/produtos/${curso}`, { ...produto, prevenda: { inicio }, ...(conteudo && { conteudo }) })).status, 200);
  const pedidos = [];
  for (const compra of compras) {
    const pago = compra.paidAt ?? new Date().toISOString();
    const pedido = { id: randomUUID(), emissor: 'payments', estado: 'pago', valor: 9990, email, nome: 'Marina de Teste', metodo: 'pix', produto: curso, titulo: 'IA para devs', createdAt: pago, paidAt: pago, desistencia: { dias: 30, contaDe: 'inicio', inicio }, ...compra };
    await s.app.storage.create('orders', pedido); pedidos.push(pedido);
    if (pedido.estado === 'pago') assert.equal((await s.admin('POST', '/acessos/conceder', { email, produto: pedido.produto })).status, 200);
  }
  await s.context.addCookies([{ name: 'labs_acesso', value: signer(s.config.ACCESS_SECRET).sign({ k: 'conta', e: email, x: Date.now() + 3600000 }), url: s.origin }]);
  await s.context.addInitScript(visto => { if (visto) localStorage.setItem('rogplabs_guia', 'visto'); }, !guia);
  const ir = async (hash = '') => { await s.page.goto(`${s.origin}/acesso/${hash}`); await s.page.locator('[data-state=carregando]').waitFor({ state: 'hidden' }); const aviso = s.page.locator('.measurement-notice'); if (await aviso.isVisible()) await semMedicao(s.page); };
  return { ...s, pedidos, ir, tela: instrumentar(s.page, w) };
}
const aulas = { aulas: [{ titulo: 'Peça com limite', video: 'aaaaaaaaaaa', duracao: '12 min', resumo: 'Diga o que muda, o que não muda e como conferir.' }, { titulo: 'Deixe o teste falhar', video: 'bbbbbbbbbbb', duracao: '9 min' }, { titulo: 'Entregue com prova', video: 'ccccccccccc' }],
  prompts: [{ titulo: 'Pedido com limite', uso: 'Troque o que está entre colchetes.', texto: 'Mude só [arquivo]. Não altere a API.\nRode os testes e mostre a saída.' }], arquivos: [] };

describe('área do cliente', { concurrency: 4 }, () => {
  for (const [w, h] of larguras) {
    it(`${w} px: do Pix pago à devolução, com um pedido, um aviso e o acesso encerrado no fim`, async t => {
      const pay = rogpayFalso(), avisos = [];
      const s = await abrir(t, { viewport: { width: w, height: h }, env: { ...pay.env, ACCESS_MAIL_ALERT_TEMPLATE_ID: '11' }, handle: async (url, init) => { if (url.endsWith('/api/tx') && JSON.parse(init.body).template_id === 11) { avisos.push(JSON.parse(init.body)); return Response.json({ data: true }); } return pay.handle(url, init); } });
      const { origin, page, errors, app } = s, tela = instrumentar(page, w);
      await page.goto(`${origin}/recursos/${curso}/comprar/`); await semMedicao(page);
      await (await preencher(page)).click(); await page.locator('[data-pix]:not([hidden])').waitFor();
      pay.muda('received');
      await page.getByRole('link', { name: 'Abrir na área do cliente' }).click({ timeout: 30000 });

      await page.getByRole('heading', { level: 1, name: 'Oi, Marina' }).waitFor();
      const { data: [pedido] } = { data: await app.storage.all('orders') };
      const fim = mais(pedido.desistencia.inicio, 30);
      assert.deepEqual(await page.locator('.meu .datas time').evaluateAll(itens => itens.map(item => item.dateTime)), [hoje(), pedido.desistencia.inicio, fim]);
      assert.equal(await page.locator('.guia').count(), 1); await tela('guia-1');
      await page.getByRole('button', { name: 'Próximo' }).click(); assert.match(await page.locator('.guia h2').textContent(), /^A turma começa em /); await tela('guia-2');
      await page.getByRole('button', { name: 'Próximo' }).click(); assert.match(await page.locator('.guia').textContent(), /WhatsApp/); await tela('guia-3');
      await page.getByRole('button', { name: 'Entendi' }).click(); assert.equal(await page.locator('.guia').count(), 0);
      await page.reload(); await page.getByRole('heading', { level: 1, name: 'Oi, Marina' }).waitFor(); assert.equal(await page.locator('.guia').count(), 0, 'o guia aparece uma vez só');
      await page.getByRole('button', { name: 'Ver o guia' }).click(); assert.equal(await page.locator('.guia').count(), 1);
      await page.keyboard.press('Escape'); assert.equal(await page.locator('.guia').count(), 0);
      assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Ver o guia');
      await page.locator('[data-outros] a').first().waitFor(); assert.equal(await page.locator('[data-outros] a').count(), 2);
      await tela('painel');

      await page.getByRole('link', { name: 'Recibo' }).click(); assert.match(await page.locator('[data-recibo]').textContent(), new RegExp(pedido.id)); await tela('recibo');
      await page.goBack(); await page.getByRole('link', { name: 'Pedir devolução' }).click();
      await page.getByRole('heading', { name: 'Quer desistir da compra?' }).waitFor();
      assert.match(await page.locator('[data-devolucao=pedir]').textContent(), /Nossa equipe faz a devolução/); await tela('devolucao');
      await page.getByLabel('O que não funcionou para você?').fill('Sem tempo agora');
      await page.route('**/api/acesso/devolucao', route => route.abort());
      await page.getByRole('button', { name: 'Pedir a devolução' }).click(); await page.getByText('Seu texto continua aqui').waitFor();
      assert.equal(await page.getByLabel('O que não funcionou para você?').inputValue(), 'Sem tempo agora'); await tela('devolucao-sem-rede');
      await page.unroute('**/api/acesso/devolucao');
      await page.getByRole('button', { name: 'Pedir a devolução' }).dblclick();
      await page.getByRole('heading', { name: 'Recebemos seu pedido' }).waitFor(); await tela('devolucao-pedida');
      const gravado = await app.storage.get('orders', pedido.id);
      assert.equal(gravado.devolucaoPedida.motivo, 'Sem tempo agora'); assert.equal(gravado.estado, 'pago');
      await page.getByRole('link', { name: 'Voltar' }).click(); await page.getByRole('link', { name: 'Devolução pedida' }).waitFor();
      assert.equal(await page.locator('.meu').count(), 1); await tela('painel-devolucao-pedida');
      assert.equal(avisos.length, 1); assert.doesNotMatch(JSON.stringify(avisos), /marina|Sem tempo/i);

      // A equipe devolve pelo rogpay, que avisa a loja.
      pay.muda('refunded');
      const raw = JSON.stringify({ charge_id: `chg_${pedido.id.slice(0, 8)}`, order_id: pedido.id, amount_cents: pedido.valor, refunded_amount_cents: pedido.valor, currency: 'BRL', type: 'charge.refunded', sequence: pay.sequencia, version: 1, event_id: randomUUID(), occurred_at: new Date().toISOString() });
      const quando = String(Math.floor(Date.now() / 1000));
      const aviso = await fetch(`${origin}/webhooks/payments`, { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'x-payments-timestamp': quando, 'x-payments-signature': `v1=${createHmac('sha256', pay.env.PAYMENTS_WEBHOOK_SECRET).update(`${quando}.`).update(raw).digest('hex')}` } });
      assert.equal(aviso.status, 204);
      await page.reload(); await page.getByRole('link', { name: 'Compra devolvida' }).waitFor();
      assert.equal(await page.locator('.meu').count(), 0); await tela('painel-devolvida');
      await page.getByRole('link', { name: 'Compra devolvida' }).click(); await page.getByRole('heading', { name: 'Compra devolvida' }).waitFor(); await tela('devolvida');
      assert.deepEqual(errors, []);
    });

    it(`${w} px: em rede lenta, a foto do curso tem lugar guardado, vem antes das outras e fica no navegador`, async t => {
      const { page, ir, origin, context, errors } = await conta(t, w, h);
      await ir(); // Primeira visita: o resto da página já fica guardado, e o aviso de medição sai da frente.
      const outra = await context.newPage(), cdp = await context.newCDPSession(outra), fotos = [];
      cdp.on('Network.requestWillBeSent', ({ request }) => { if (request.url.includes('/fotos/')) fotos.push([request.url.split('/').at(-1), request.initialPriority]); });
      await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50000, uploadThroughput: 50000 }); // 3G lenta: 400 kbit/s.
      await outra.goto(`${origin}/acesso/`, { waitUntil: 'commit' });
      const foto = outra.locator('.meu figure img'), lugar = outra.locator('.meu figure');
      await foto.waitFor({ state: 'attached', timeout: 60000 }); await outra.locator('.meu .datas').waitFor();
      assert.equal(await foto.evaluate(img => img.complete), false, 'a conferência começa antes de a foto chegar');
      const medir = async () => { const { width, height } = await lugar.boundingBox(); return { width, height }; };
      const antes = await medir(); assert.ok(antes.height >= 288, 'o lugar da foto já existe');
      // Direto do navegador: page.screenshot espera as fontes, e a foto chegaria antes.
      await writeFile(join(output, `area-rede-lenta-antes-${w}.png`), Buffer.from((await cdp.send('Page.captureScreenshot')).data, 'base64'));
      assert.equal(await foto.evaluate(img => img.complete), false, 'a captura é de antes da foto');
      await foto.evaluate(img => img.decode());
      assert.deepEqual(await medir(), antes, 'o lugar não muda de tamanho quando a foto chega');
      assert.equal(fotos[0][0].replace('-800', ''), 'mesa-plantas.webp'); assert.equal(fotos[0][1], 'High');
      assert.deepEqual(await outra.locator('[data-outros] img').evaluateAll(itens => itens.map(img => [img.loading, img.fetchPriority])), [['lazy', 'auto'], ['lazy', 'auto']]);
      await outra.screenshot({ path: join(output, `area-rede-lenta-depois-${w}.png`) });
      // Quem volta à página não baixa a foto de novo.
      await page.reload(); await page.locator('.meu figure img').evaluate(img => img.decode());
      assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').find(item => item.name.includes('/fotos/mesa-plantas')).transferSize), 0);
      assert.deepEqual(errors, []);
    });

    it(`${w} px: entrada por e-mail, link usado, conta vazia e servidor fora`, async t => {
      const { origin, page, errors, asaas, admin, browser } = await abrir(t, { viewport: { width: w, height: h } }), tela = instrumentar(page, w);
      await page.goto(`${origin}/acesso/`); await semMedicao(page);
      await page.getByRole('heading', { name: 'Entre pelo seu e-mail' }).waitFor(); await tela('entrar');
      await page.getByRole('button', { name: 'Receber o link' }).click();
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'acesso-email'); await page.getByText('Informe um e-mail válido').waitFor(); await tela('entrar-erro');
      await admin('POST', '/acessos/conceder', { email, produto: curso });
      await page.route('**/api/acesso/link', route => route.abort());
      await page.getByLabel('E-mail da compra').fill(email); await page.getByRole('button', { name: 'Receber o link' }).click(); await page.getByText('Sem conexão').waitFor();
      await page.unroute('**/api/acesso/link'); await page.getByRole('button', { name: 'Receber o link' }).click();
      await page.getByRole('heading', { name: 'Veja seu e-mail' }).waitFor(); await tela('link-enviado');
      for (let i = 0; i < 100 && !asaas.mails.length; i++) await page.waitForTimeout(50);
      const { link } = asaas.mails.at(-1).data;
      // Liberação sem compra na loja: abre o curso, sem recibo nem devolução.
      await page.goto(link); await page.getByRole('heading', { level: 1, name: 'Sua área' }).waitFor();
      assert.ok(await page.locator('[data-compras-bloco]').isHidden());
      await admin('POST', '/acessos/revogar', { email, produto: curso });
      await page.reload(); await page.getByRole('heading', { name: 'Nada liberado neste e-mail' }).waitFor(); await tela('vazia');
      await page.route('**/api/acesso/eu', route => route.fulfill({ status: 502, body: 'x' }));
      await page.reload(); await page.getByRole('heading', { name: 'Não conseguimos abrir sua área' }).waitFor(); await tela('falha');
      await page.unroute('**/api/acesso/eu'); await page.getByRole('button', { name: 'Tentar de novo' }).click();
      await page.getByRole('button', { name: 'Entrar com outro e-mail' }).click(); await page.getByRole('heading', { name: 'Entre pelo seu e-mail' }).waitFor();
      const outro = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
      await outro.goto(link); await outro.getByText('Este link expirou ou já foi usado').waitFor(); await semMedicao(outro); await tela('link-usado', outro);
      assert.deepEqual(errors.filter(erro => !erro.startsWith('502 ')), []);
    });

    it(`${w} px: turma aberta, aula, progresso e fim do prazo de devolução`, async t => {
      const passado = mais(hoje(), -40);
      const s = await conta(t, w, h, { guia: false, inicio: passado, conteudo: aulas, compras: [{ paidAt: `${mais(passado, -5)}T15:00:00Z` }, { produto: 'curso-ia-para-negocios', titulo: 'IA para negócios', desistencia: undefined }] });
      const { page } = s, negocios = '/produtos/curso-ia-para-negocios', { versao, criadoEm, atualizadoEm, publicadoEm, estado, arquivosEnviados, ...outro } = await (await s.admin('GET', negocios)).json();
      assert.equal((await s.admin('PUT', negocios, { ...outro, prevenda: { inicio: mais(hoje(), 12) } })).status, 200);
      await s.ir(); await page.getByRole('link', { name: 'Abrir a aula 1' }).waitFor(); assert.equal(await page.locator('.meu').count(), 2); assert.deepEqual(await page.locator('.meu').nth(1).locator('.datas span').allTextContents(), ['Compra paga', 'Último dia para desistir', 'Primeira aula']); await s.tela('painel-turma-aberta');
      await page.getByRole('link', { name: 'Abrir a aula 1' }).click(); await page.getByRole('heading', { level: 1, name: 'Peça com limite' }).waitFor();
      assert.match(page.url(), /#aula\/curso-ia-para-devs\/1$/); assert.equal(await page.locator('iframe').count(), 0); await s.tela('aula');
      await page.getByRole('button', { name: 'Marcar como vista' }).click(); await page.getByText('1 de 3 aulas vistas').waitFor();
      await page.keyboard.press('j'); await page.getByRole('heading', { level: 1, name: 'Deixe o teste falhar' }).waitFor(); await s.tela('aula-2');
      await page.route('**/youtube-nocookie.com/**', route => route.fulfill({ body: '' }));
      await page.getByRole('button', { name: 'Assistir: Deixe o teste falhar' }).click(); assert.equal(await page.locator('iframe').count(), 1);
      await page.goBack(); await page.goBack(); await page.getByRole('link', { name: 'Continuar na aula 2' }).waitFor(); assert.equal(await page.locator('iframe').count(), 0);
      await s.ir(`#devolucao/${s.pedidos[0].id}`); await page.getByRole('heading', { name: 'O prazo terminou' }).waitFor(); await s.tela('devolucao-fora-do-prazo');
      assert.ok(await page.locator('[data-devolucao-form]').isHidden());
      assert.deepEqual(s.errors, []);
    });
  }

  it('sem JavaScript, a página diz como pedir ajuda', async t => {
    const { origin, page } = await abrir(t, { contexto: { javaScriptEnabled: false } });
    await page.goto(`${origin}/acesso/`); assert.ok(await page.getByRole('heading', { name: 'Ligue o JavaScript para entrar' }).isVisible());
  });
});
