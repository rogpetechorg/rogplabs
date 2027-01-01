// Segunda turma é produto novo: a data de uma turma que já começou e foi vendida só vai para mais tarde com confirmação.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { dayOf } from '../../app/models/withdrawal.mjs';
import { ADMIN_TOKEN, setup } from '../support.mjs';

const id = 'curso-turma', hoje = dayOf(Date.now()), dia = n => new Date(Date.parse(hoje) + n * 86400000).toISOString().slice(0, 10);
const curso = (inicio, extra = {}) => ({ id, tipo: 'curso', titulo: 'Curso com turma', resumo: 'Curso com turma para o teste', preco: 9990, entregaveis: [], prevenda: inicio && { inicio }, ...extra });

// `inicio`: data gravada no produto. `pedido`: compra feita com ela; null deixa o produto sem venda.
async function loja(t, { inicio = dia(-4), pedido = {} } = {}) {
  const lab = await setup(); t.after(lab.close);
  assert.equal((await lab.admin('PUT', `/produtos/${id}`, curso(inicio))).status, 201);
  const vender = extra => lab.app.storage.create('orders', { id: randomUUID(), estado: 'pago', valor: 9990, produto: id, email: 'cliente@example.com', createdAt: new Date().toISOString(), paidAt: new Date().toISOString(), desistencia: { dias: 30, inicio }, ...extra });
  if (pedido) await vender(pedido);
  const salvar = async (data, extra) => { const r = await lab.admin('PUT', `/produtos/${id}`, curso(data, extra)); return { http: r.status, ...(await r.json()) }; };
  const importar = async (data, extra, corpo = {}) => { const r = await lab.admin('POST', '/produtos/importar', { produtos: [curso(data, extra)], ...corpo }); return { http: r.status, ...(await r.json()) }; };
  const gravado = async () => (await lab.admin('GET', `/produtos/${id}`)).json();
  const adiamentos = async () => (await (await lab.admin('GET', '/auditoria')).json()).registros.filter(r => r.acao === 'produto.adiar_turma');
  return { lab, vender, salvar, importar, gravado, adiamentos };
}
const recusou = (r, campos = r.campos) => { assert.equal(r.http, 422); assert.match(campos['prevenda.inicio'], /já começou e tem compra paga\. Turma nova é produto novo/); };

test('turma que começou e foi vendida: a data não vai para mais tarde na gravação nem na importação', async t => {
  const s = await loja(t), antes = await s.gravado();
  for (const data of [dia(-3), hoje, dia(140)]) recusou(await s.salvar(data));
  const lote = await s.importar(dia(140)); recusou(lote, lote.produtos[id]);
  const simulado = await s.importar(dia(140), {}, { simular: true }); recusou(simulado, simulado.produtos[id]);
  assert.deepEqual([await s.gravado(), await s.adiamentos()], [antes, []]);
  // O resto do produto continua editável, e antecipar também.
  assert.equal((await s.salvar(dia(-4), { titulo: 'Outro título' })).http, 200);
  assert.equal((await s.salvar(dia(-6))).http, 200);
});

test('o dia do início já conta como turma começada; antes dele a data muda sem confirmação', async t => {
  recusou(await (await loja(t, { inicio: hoje })).salvar(dia(1)));
  const s = await loja(t, { inicio: dia(1) });
  assert.equal((await s.salvar(dia(9))).http, 200);
  assert.equal((await s.salvar(null)).http, 200); assert.equal((await s.salvar(dia(20))).http, 200);
  assert.deepEqual(await s.adiamentos(), []);
});

test('só compra paga e não estornada segura a data', async t => {
  for (const pedido of [null, { estado: 'aguardando', paidAt: undefined }, { estado: 'estornado' }, { valor: 0 }, { produto: 'kit-teste' }]) {
    assert.equal((await (await loja(t, { pedido })).salvar(dia(140))).http, 200, JSON.stringify(pedido));
  }
  recusou(await (await loja(t, { pedido: { estado: 'em_revisao' } })).salvar(dia(140)));
  // Compra sem turma: o produto ganhou a data depois, e ninguém tem prazo contado do início.
  assert.equal((await (await loja(t, { inicio: null, pedido: { desistencia: { dias: 7 } } })).salvar(dia(20))).http, 200);
});

test('data apagada não volta sem confirmação, nem passando por publicar e despublicar', async t => {
  const s = await loja(t);
  assert.equal((await s.salvar(null)).http, 200); assert.equal((await s.salvar(null, { titulo: 'Sem data ainda' })).http, 200);
  for (const acao of ['arquivar', 'despublicar']) assert.equal((await s.lab.admin('POST', `/produtos/${id}/${acao}`)).status, 200);
  for (const data of [dia(140), dia(-4)]) recusou(await s.salvar(data));
  assert.equal((await s.salvar(dia(3), { confirmarAdiamento: dia(3) })).http, 200);
  assert.equal((await s.gravado()).ultimoInicio, undefined); assert.deepEqual((await s.adiamentos())[0].detalhe, { de: dia(-4), para: dia(3) });
});

test('data apagada antes desta regra: vale a turma gravada nas compras pagas', async t => {
  const s = await loja(t, { inicio: null, pedido: { desistencia: { dias: 30, inicio: dia(-4) } } });
  await s.vender({ desistencia: { dias: 30, inicio: dia(9) } });
  recusou(await s.salvar(dia(140)));
});

test('adiamento de última hora passa com a data confirmada, só naquele envio, e fica na auditoria', async t => {
  const s = await loja(t);
  for (const confirmarAdiamento of [true, '', dia(8), null]) assert.ok((await s.salvar(dia(7), { confirmarAdiamento })).campos.confirmarAdiamento, String(confirmarAdiamento));
  const ok = await s.salvar(dia(7), { confirmarAdiamento: dia(7) });
  assert.deepEqual([ok.http, ok.prevenda.inicio, ok.confirmarAdiamento, (await s.gravado()).confirmarAdiamento], [200, dia(7), undefined, undefined]);
  const [registro, ...outros] = await s.adiamentos();
  assert.deepEqual([registro.alvo, registro.detalhe, registro.quem.length > 3, outros], [id, { de: dia(-4), para: dia(7) }, true, []]);
  // Confirmação sem adiamento não vira registro.
  assert.equal((await s.salvar(dia(7), { confirmarAdiamento: dia(7) })).http, 200); assert.equal((await s.adiamentos()).length, 1);
});

test('importação com a data confirmada: a simulação avisa, e a gravação audita', async t => {
  const s = await loja(t), de = dia(-4), para = dia(7);
  const simulado = await s.importar(para, { confirmarAdiamento: para }, { simular: true });
  assert.deepEqual([simulado.plano, await s.adiamentos(), (await s.gravado()).prevenda.inicio], [[{ id, acao: 'atualizar', adiamento: { de, para } }], [], de]);
  assert.equal((await s.importar(para, { confirmarAdiamento: para })).http, 200);
  assert.deepEqual((await s.adiamentos()).map(r => r.detalhe), [{ de, para }]);
});

test('comando labs: salvar e importar recusam com a mensagem, e passam com a confirmação no arquivo', async t => {
  const s = await loja(t), arquivo = join(s.lab.dir, 'curso.json');
  const labs = async (acao, conteudo) => {
    await writeFile(arquivo, JSON.stringify(conteudo));
    return new Promise(done => execFile(process.execPath, ['bin/labs.mjs', 'produtos', acao, arquivo], { env: { ...process.env, LABS_URL: s.lab.base, LABS_TOKEN: ADMIN_TOKEN } }, (error, out, err) => done({ codigo: error?.code ?? 0, texto: out + err })));
  };
  for (const [acao, corpo] of [['salvar', curso(dia(140))], ['importar', { produtos: [curso(dia(140))] }]]) {
    const r = await labs(acao, corpo); assert.notEqual(r.codigo, 0); assert.match(r.texto, /Turma nova é produto novo/);
  }
  const ok = await labs('salvar', curso(dia(7), { confirmarAdiamento: dia(7) })); assert.equal(ok.codigo, 0, ok.texto);
  assert.equal((await s.adiamentos()).length, 1);
});
