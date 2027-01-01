// Compra pelo rogpay falso, em 390 e 1440 px: cada etapa e cada desvio. As capturas saem em ARTIFACT_DIR.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { saleDates, withdrawalDeadline } from '../../app/models/withdrawal.mjs';
import { diaLongo } from '../../app/helpers/datas.ts';
import { abrir, captura, legivel, preencher, rogpayFalso, semEstouro, semMedicao } from './apoio.mjs';

const CURSO = 'curso-ia-para-devs';
const janelas = [{ width: 390, height: 844 }, { width: 1440, height: 900 }];

async function comprando(t, viewport, inicial, opcoes) {
  const pay = rogpayFalso(inicial);
  const loja = await abrir(t, { viewport, env: pay.env, handle: pay.handle, contexto: { reducedMotion: 'reduce' }, ...opcoes });
  const { page, origin } = loja, w = viewport.width;
  // Início daqui a alguns dias: a data do catálogo passa, e o teste não pode depender dela.
  const { versao, criadoEm, atualizadoEm, publicadoEm, estado, arquivosEnviados, ...produto } = await (await loja.admin('GET', `/produtos/${CURSO}`)).json();
  const inicio = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(Date.now() + 10 * 86400000);
  assert.equal((await loja.admin('PUT', `/produtos/${CURSO}`, { ...produto, prevenda: { inicio } })).status, 200);
  await page.goto(`${origin}/recursos/${CURSO}/comprar/`); await semMedicao(page);
  const etapa = nome => page.getByRole('heading', { level: 1, name: nome }).waitFor({ timeout: 25000 });
  const tela = async nome => { await semEstouro(page); assert.equal(await page.locator('h1:visible').count(), 1); await captura(page, `${nome}-${w}`); };
  const pedidos = () => loja.app.storage.all('orders');
  return { ...loja, pay, w, etapa, tela, pedidos, inicio };
}

describe('compra pelo rogpay', { concurrency: 4 }, () => {
  for (const viewport of janelas) {
    it(`${viewport.width}px: do curso ao pagamento confirmado, com o mesmo prazo de desistência na página, no botão e no pedido`, async t => {
      const { page, origin, pay, etapa, tela, errors, pedidos, inicio } = await comprando(t, viewport, { qr: false });
      await page.goto(`${origin}/recursos/${CURSO}/`);
      const { desistencia: prazo, regra } = saleDates({ prevenda: { inicio } });
      assert.equal(await page.locator('[data-desistencia]').getAttribute('data-desistencia'), prazo);
      assert.deepEqual(await page.locator('.faixa-datas time').evaluateAll(itens => itens.map(item => item.dateTime)), [inicio, prazo]);
      await tela('curso');
      await page.locator('a[data-cta=recurso-comprar]:visible').first().click(); await page.waitForURL('**/comprar/');
      assert.equal((await page.locator('[data-desistir]').textContent()).trim(), `Se você pagar hoje, o último dia para desistir é ${diaLongo(prazo)}. ${regra}`);
      await tela('dados');

      const gerar = page.getByRole('button', { name: 'Gerar o Pix' }); await legivel(gerar);
      await gerar.click();
      assert.equal(await page.locator('[data-error]:not([hidden])').count(), 4);
      assert.equal(await page.evaluate(() => document.activeElement.name), 'nome');
      await tela('dados-erros');
      assert.equal(pay.clientes.length, 0);

      await (await preencher(page)).click();
      await etapa('Estamos gerando o seu Pix'); await tela('pix-gerando');
      pay.qr = true;
      await etapa(/^Pague R\$\s99,90/); await tela('pix');
      await page.locator('[data-copy]').click();

      await page.route('**/api/pedidos/*', route => route.abort());
      await page.locator('[data-rede]:not([hidden])').filter({ hasText: 'Sem conexão' }).waitFor({ timeout: 25000 });
      await tela('pix-sem-rede');
      await page.unroute('**/api/pedidos/*');
      pay.muda('received');
      await etapa('IA para devs é seu, Marina.');
      assert.ok(await page.locator('[data-rede]').isHidden());
      const [pedido] = await pedidos();
      assert.equal(await page.locator('[data-paid] [data-datas-fim]').getAttribute('datetime'), withdrawalDeadline(pedido));
      assert.equal(withdrawalDeadline(pedido), prazo);
      await tela('pago');
      await page.goto(`${origin}/recursos/${CURSO}/comprar/`); await etapa('Você já comprou este curso'); await tela('ja-comprado');
      assert.equal((await pedidos()).length, 1);
      assert.deepEqual(errors, []);
    });

    it(`${viewport.width}px: Pix vencido gera outro com os mesmos dados; cancelado e em conferência dizem o que fazer`, async t => {
      const { page, pay, etapa, tela, errors, pedidos } = await comprando(t, viewport);
      await (await preencher(page)).click();
      await etapa(/^Pague/);
      pay.muda('overdue');
      await etapa('Este Pix venceu'); await tela('pix-vencido');
      pay.estado = 'pending';
      await page.getByRole('button', { name: 'Gerar outro Pix' }).click();
      await etapa(/^Pague/);
      assert.equal((await pedidos()).length, 2);
      pay.muda('disputed');
      await etapa('Estamos conferindo o seu pagamento'); await tela('conferencia');
      assert.ok(await page.locator('[data-checkout-form]').isHidden());
      pay.muda('canceled');
      await etapa('O pagamento foi cancelado').catch(async () => etapa('Esta cobrança não vale mais')); await tela('cancelado');
      assert.deepEqual(errors, []);
    });

    it(`${viewport.width}px: documento recusado pelo rogpay mostra o erro no campo e a segunda tentativa passa, sem pedido preso`, async t => {
      const { page, pay, etapa, tela, errors, pedidos } = await comprando(t, viewport, { documento: 'provider_rejected' });
      await (await preencher(page, { doc: '12abc34501de35' })).click();
      const erro = page.locator('[data-error=cpfCnpj]:not([hidden])');
      await erro.filter({ hasText: 'foi recusado e nada foi cobrado' }).waitFor();
      assert.equal(await page.evaluate(() => document.activeElement.name), 'cpfCnpj');
      assert.equal(pay.clientes[0].tax_id, '12ABC34501DE35');
      await tela('documento-recusado');
      assert.deepEqual((await pedidos()).map(p => [p.estado, p.paymentIssue]), [['falhou', 'documento_recusado']]);
      pay.documento = 'aceito';
      await page.getByLabel('CPF ou CNPJ', { exact: true }).fill('529.982.247-25');
      assert.ok(await erro.isHidden());
      await page.getByRole('button', { name: 'Gerar o Pix' }).click();
      await etapa(/^Pague/);
      assert.equal(pay.pedidos.length, 1);
      assert.deepEqual((await pedidos()).map(p => p.estado).sort(), ['aguardando', 'falhou']);
      assert.deepEqual(errors, []);
    });
  }

  it('campos: máscara de CPF e de CNPJ com letras, correção no meio, erro ao sair e teclado', async t => {
    const { page, tela } = await comprando(t, janelas[0], {}, { contexto: { reducedMotion: 'reduce', hasTouch: true, isMobile: true } });
    const doc = page.getByLabel('CPF ou CNPJ', { exact: true });
    await doc.pressSequentially('52998224725'); assert.equal(await doc.inputValue(), '529.982.247-25');
    await doc.fill(''); await doc.pressSequentially('12abc34501de35'); assert.equal(await doc.inputValue(), '12.ABC.345/01DE-35');
    await doc.evaluate(el => el.setSelectionRange(4, 4)); await page.keyboard.press('Backspace'); await page.keyboard.type('x');
    assert.equal(await doc.inputValue(), '12.XBC.345/01DE-35');
    assert.equal(await doc.evaluate(el => el.selectionStart), 4);
    await page.getByLabel('E-mail').fill('marina@'); await page.getByLabel('Nome completo').focus();
    await page.locator('[data-error=email]:not([hidden])').waitFor();
    assert.match(await page.locator('[data-error=cpfCnpj]').textContent(), /não confere/);
    await page.getByLabel('E-mail').fill('marina@example.com'); assert.ok(await page.locator('[data-error=email]').isHidden());
    assert.equal(await doc.getAttribute('inputmode'), 'numeric');
    await page.getByRole('button', { name: 'Meu CNPJ tem letras' }).click();
    assert.equal(await doc.evaluate(el => el.inputMode), 'text');
    assert.deepEqual(await page.locator('[data-checkout-form] input').evaluateAll(els => els.map(el => el.autocomplete)), ['name', 'email', 'off', '', '']);
    await tela('dados-celular');
  });

  it('rede caída ao gerar: a pessoa vê o aviso, os dados ficam e o novo clique cria uma cobrança só', async t => {
    const { page, pay, etapa, tela, pedidos } = await comprando(t, janelas[0]);
    await page.route('**/api/pedidos', route => route.abort());
    const gerar = await preencher(page); await gerar.click();
    await page.locator('[data-checkout-message][data-erro]').filter({ hasText: 'Sem conexão' }).waitFor(); await tela('dados-sem-rede');
    await page.unroute('**/api/pedidos'); await gerar.click(); await etapa(/^Pague/);
    assert.equal(pay.pedidos.length, 1); assert.equal((await pedidos()).length, 1);
  });

  it('página do curso: os blocos entram ao rolar e ficam inteiros sem JavaScript ou com movimento reduzido', async t => {
    const pay = rogpayFalso(), { browser, origin } = await abrir(t, { env: pay.env, handle: pay.handle });
    const apagados = page => page.locator('.curso-pagina :is(h2, .capa, .datas, figure)').evaluateAll(els => els.filter(el => { for (let e = el; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 0.98) return true; return false; }).length);
    for (const viewport of janelas) {
      for (const [contexto, anima] of [[{ reducedMotion: 'reduce' }, false], [{ reducedMotion: 'reduce', javaScriptEnabled: false }, false], [{}, true], [{ javaScriptEnabled: false }, true]]) {
        const context = await browser.newContext({ viewport, ...contexto }), page = await context.newPage();
        await page.goto(`${origin}/recursos/${CURSO}/`);
        assert.equal(await apagados(page) > 0, anima, JSON.stringify(contexto));
        for (const secao of ['.pratica', '.paraquem', '.conduz', '.outros']) {
          const alvo = page.locator(`${secao} h2`); await alvo.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await page.waitForTimeout(150);
          assert.ok(await alvo.evaluate(el => { for (let e = el; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 0.98) return false; return true; }), `${secao} apagada ${JSON.stringify(contexto)}`);
        }
        await context.close();
      }
    }
  });
});
