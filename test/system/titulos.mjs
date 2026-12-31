// Nenhuma palavra de título partida em duas linhas nem maior que a coluna, do celular ao monitor largo.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { signer } from '../../lib/tokens.mjs';
import { abrir, rogpayFalso } from './apoio.mjs';

const larguras = [320, 390, 768, 1024, 1280, 1440, 1920];
const cursos = ['curso-ia-para-devs', 'curso-ia-para-negocios', 'curso-programacao-com-ia'];

// `overflow-wrap` esconde a palavra que não cabe: ela continua na coluna, mas em dois pedaços.
const defeitos = page => page.evaluate(async () => {
  await document.fonts.ready;
  const achados = [];
  for (const titulo of document.querySelectorAll('h1, h2')) {
    if (!titulo.checkVisibility()) continue;
    const coluna = titulo.getBoundingClientRect(), textos = document.createTreeWalker(titulo, NodeFilter.SHOW_TEXT);
    while (textos.nextNode()) for (const { 0: palavra, index } of textos.currentNode.data.matchAll(/\S+/g)) {
      const trecho = document.createRange(); trecho.setStart(textos.currentNode, index); trecho.setEnd(textos.currentNode, index + palavra.length);
      const linhas = new Set([...trecho.getClientRects()].map(r => Math.round(r.top)));
      if (linhas.size > 1) achados.push(`"${palavra}" em ${linhas.size} linhas: ${titulo.textContent.trim()}`);
      else if (trecho.getBoundingClientRect().right > coluna.right + 1) achados.push(`"${palavra}" passa da coluna: ${titulo.textContent.trim()}`);
    }
  }
  return achados;
});

describe('títulos', { concurrency: 3 }, () => {
  async function medir(page, nome) {
    const erros = [];
    for (const width of larguras) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.locator('h1:visible').count(), `${nome}: sem h1`);
      erros.push(...(await defeitos(page)).map(erro => `${nome}, ${width} px: ${erro}`));
    }
    assert.deepEqual(erros, []);
  }

  it('páginas de curso e "Seus dados"', async t => {
    const pay = rogpayFalso(), { page, origin } = await abrir(t, { env: pay.env, handle: pay.handle });
    for (const id of cursos) for (const [caminho, nome] of [['', id], ['comprar/', `${id}, Seus dados`]]) {
      await page.goto(`${origin}/recursos/${id}/${caminho}`);
      await t.test(nome, () => medir(page, nome));
    }
  });

  it('área do cliente: entrada, painel, recibo e devolução', async t => {
    const s = await abrir(t), { page, origin } = s, email = 'marina@example.com', agora = new Date().toISOString();
    await page.goto(`${origin}/acesso/`); await page.getByRole('heading', { name: 'Entre pelo seu e-mail' }).waitFor();
    await t.test('entrada', () => medir(page, 'entrada'));
    // As três compras juntas põem os três títulos no painel.
    const pedidos = cursos.map(() => randomUUID());
    for (const [i, produto] of cursos.entries()) {
      await s.app.storage.create('orders', { id: pedidos[i], emissor: 'payments', estado: 'pago', valor: 9990, email, nome: 'Marina Teste', metodo: 'pix', produto, titulo: produto, createdAt: agora, paidAt: agora });
      assert.equal((await s.admin('POST', '/acessos/conceder', { email, produto })).status, 200);
    }
    await s.context.addCookies([{ name: 'labs_acesso', value: signer(s.config.ACCESS_SECRET).sign({ k: 'conta', e: email, x: Date.now() + 3600000 }), url: origin }]);
    await page.reload(); await page.getByRole('heading', { level: 1, name: 'Oi, Marina' }).waitFor(); assert.equal(await page.locator('.meu h2').count(), 3);
    await t.test('painel com os três cursos', () => medir(page, 'painel'));
    for (const [tela, titulo] of [['recibo', 'Recibo'], ['devolucao', 'Quer desistir da compra?']]) {
      await page.goto(`${origin}/acesso/#${tela}/${pedidos[0]}`); await page.getByRole('heading', { level: 1, name: titulo }).waitFor();
      await t.test(tela, () => medir(page, tela));
    }
  });
});
