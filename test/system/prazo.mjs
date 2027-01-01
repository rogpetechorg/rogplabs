// Prazo de desistência visto por quem compra antes, no dia e depois do início da turma, em 390 e 1440 px:
// o mesmo dia e a mesma frase na página do curso, na compra, no e-mail, na área do cliente e nos termos. As capturas saem em ARTIFACT_DIR.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diaLongo } from '../../app/helpers/datas.ts';
import { abrir, captura, preencher, rogpayFalso, semEstouro, semMedicao } from './apoio.mjs';

const CURSO = 'curso-ia-para-devs';
const REGRA = 'Dá para desistir em até 30 dias depois do início da turma. Quem paga no dia do início ou depois tem 30 dias depois do pagamento. Devolvemos o valor inteiro.';
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(Date.now());
const mais = (dia, dias) => new Date(Date.parse(dia) + dias * 86400000).toISOString().slice(0, 10);
const texto = async local => (await local.textContent()).replace(/\s+/g, ' ').trim();

describe('prazo de desistência', { concurrency: 3 }, () => {
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const [quando, inicioEm, fimEm] of [['antes', 5, 35], ['no-dia', 0, 30], ['depois', -10, 30]]) {
    it(`${w} px: compra ${quando.replace('-', ' ')} do início da turma`, async t => {
      const pay = rogpayFalso(), mails = [], inicio = mais(hoje(), inicioEm), fim = mais(hoje(), fimEm);
      const s = await abrir(t, { viewport: { width: w, height: h }, env: { ...pay.env, ACCESS_MAIL_ALERT_TEMPLATE_ID: '11' }, contexto: { reducedMotion: 'reduce' }, handle: async (url, init) => { if (url.endsWith('/api/tx')) { mails.push(JSON.parse(init.body)); return Response.json({ data: true }); } return pay.handle(url, init); } });
      const { page, origin, errors } = s, tela = async nome => { await semEstouro(page); assert.equal(await page.locator('h1:visible').count(), 1, nome); await captura(page, `prazo-${quando}-${nome}-${w}`); };
      const { versao, criadoEm, atualizadoEm, publicadoEm, estado, arquivosEnviados, ...produto } = await (await s.admin('GET', `/produtos/${CURSO}`)).json();
      assert.equal((await s.admin('PUT', `/produtos/${CURSO}`, { ...produto, prevenda: { inicio } })).status, 200);

      await page.goto(`${origin}/recursos/${CURSO}/`); await semMedicao(page);
      assert.equal(await page.locator('[data-desistencia]').getAttribute('data-desistencia'), fim); assert.equal(await texto(page.locator('[data-regra]')), REGRA);
      assert.equal(await page.locator('.faixa-datas').count(), inicioEm > 0 ? 1 : 0); await tela('curso');

      await page.goto(`${origin}/recursos/${CURSO}/comprar/`);
      assert.equal(await texto(page.locator('[data-desistir]')), `Se você pagar hoje, o último dia para desistir é ${diaLongo(fim)}. ${REGRA}`); await tela('compra');
      await (await preencher(page)).click(); await page.locator('[data-pix]:not([hidden])').waitFor(); pay.muda('received');
      await page.getByRole('link', { name: 'Abrir na área do cliente' }).waitFor({ timeout: 30000 }); await tela('pago');

      const [pedido] = await s.app.storage.all('orders'); assert.equal(pedido.desistencia.inicio, inicio);
      await page.getByRole('link', { name: 'Abrir na área do cliente' }).click(); await page.getByRole('heading', { level: 1, name: 'Oi, Marina' }).waitFor(); await page.keyboard.press('Escape');
      const datas = [[hoje(), 'Compra paga'], [inicio, 'Primeira aula'], [fim, 'Último dia para desistir']].sort(([a], [b]) => a.localeCompare(b));
      assert.deepEqual(await page.locator('.meu .datas li').evaluateAll(itens => itens.map(item => [item.querySelector('time').dateTime, item.querySelector('span').textContent])), datas); await tela('area');
      await page.getByRole('link', { name: 'Pedir devolução' }).click(); await page.getByRole('heading', { name: 'Quer desistir da compra?' }).waitFor();
      assert.equal(await texto(page.locator('[data-devolucao=pedir] [data-prazo]')), diaLongo(fim)); assert.equal(await texto(page.locator('[data-devolucao=pedir] [data-regra]')), REGRA); await tela('devolucao');
      await page.getByRole('button', { name: 'Pedir a devolução' }).click(); await page.getByRole('heading', { name: 'Recebemos seu pedido' }).waitFor();

      const mail = async f => { for (let i = 0; i < 200 && !mails.some(f); i++) await new Promise(r => setTimeout(r, 50)); return mails.find(f).data; };
      assert.equal((await mail(m => m.data.link)).desistencia, `Último dia para desistir: ${diaLongo(fim)}. ${REGRA}`);
      const aviso = await mail(m => m.template_id === 11); assert.deepEqual([aviso.prazo, aviso.regra], [fim.split('-').reverse().join('/'), REGRA]);
      await page.goto(`${origin}/termos/#compras`); assert.ok((await texto(page.locator('.prose'))).includes(`Nos cursos com turma: ${REGRA}`)); if (quando === 'antes') await tela('termos');
      assert.deepEqual(errors, []);
    });
  }
});
