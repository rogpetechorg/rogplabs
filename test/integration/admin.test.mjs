import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setup, post, ORIGIN, products } from '../support.mjs';

const as = (base, key) => (method, path, body, headers = {}) => fetch(`${base}/api/admin${path}`, { method, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });

test('papéis: sem credencial, chave revogada e permissão insuficiente são recusadas', async () => {
  const { base, admin, close } = await setup();
  try {
    assert.equal((await fetch(`${base}/api/admin/produtos`)).status, 401);
    assert.equal((await as(base, 'labs_errada.xxxxxxxxxxxxxxxxxxxxxxxx')('GET', '/produtos')).status, 401);
    const created = await (await admin('POST', '/chaves', { nome: 'agente de suporte', papel: 'suporte' })).json();
    assert.match(created.chave, /^labs_[0-9a-f-]{36}\./);
    const suporte = as(base, created.chave);
    assert.equal((await suporte('GET', '/produtos')).status, 200);
    assert.equal((await suporte('GET', '/pedidos')).status, 200);
    assert.equal((await suporte('PUT', '/produtos/novo', { ...products[2], id: 'novo' })).status, 403);
    assert.equal((await suporte('POST', '/produtos/rascunho/publicar')).status, 403);
    assert.equal((await suporte('POST', '/chaves', { nome: 'x', papel: 'admin' })).status, 403);
    const list = await (await admin('GET', '/chaves')).json();
    assert.equal(JSON.stringify(list).includes('hash'), false);
    assert.equal((await admin('DELETE', `/chaves/${created.id}`)).status, 200);
    assert.equal((await suporte('GET', '/produtos')).status, 401);
    const audit = await (await admin('GET', '/auditoria')).json();
    assert.ok(audit.registros.some(r => r.acao === 'chave.revogar' && r.quem === 'token:ADMIN_TOKEN'));
  } finally { await close(); }
});

test('CRUD: validação, versão, publicação exige conteúdo e arquivo, apagar só rascunho sem venda', async () => {
  const { base, admin, close } = await setup();
  try {
    const bad = await (await admin('PUT', '/produtos/Errado', { tipo: 'x', preco: 12.5, extra: 1 })).json();
    assert.equal(bad.error, 'produto_invalido'); assert.ok(bad.campos.id && bad.campos.tipo && bad.campos.preco && bad.campos.extra);
    const novo = { tipo: 'pack', titulo: 'Pack novo', resumo: 'Skills para agentes', preco: 6900, conteudo: { arquivos: [{ titulo: 'Skills', arquivo: 'skills.zip' }] } };
    const created = await admin('PUT', '/produtos/pack-novo', novo);
    assert.equal(created.status, 201); assert.equal((await created.json()).versao, 1);
    assert.equal((await admin('PUT', '/produtos/pack-novo', { ...novo, titulo: 'Outro' }, { 'if-match': '7' })).status, 409);
    const edited = await (await admin('PUT', '/produtos/pack-novo', { ...novo, titulo: 'Pack revisado' }, { 'if-match': '1' })).json();
    assert.equal(edited.versao, 2); assert.equal(edited.estado, 'rascunho');
    const blocked = await (await admin('POST', '/produtos/pack-novo/publicar')).json();
    assert.equal(blocked.error, 'nao_publicavel'); assert.match(JSON.stringify(blocked.campos), /skills\.zip/);
    assert.equal((await admin('PUT', '/produtos/pack-novo/arquivos/..%2Fx', new Uint8Array([1]), { 'content-type': 'application/octet-stream' })).status, 422);
    assert.equal((await admin('PUT', '/produtos/pack-novo/arquivos/skills.zip', new Uint8Array([1, 2, 3]), { 'content-type': 'application/octet-stream' })).status, 201);
    assert.equal((await admin('POST', '/produtos/pack-novo/publicar')).status, 200);
    assert.equal((await (await admin('PUT', '/produtos/pack-novo', { ...novo, estado: 'rascunho' })).json()).error, 'produto_invalido');
    assert.equal((await admin('DELETE', '/produtos/pack-novo')).status, 409);
    assert.equal((await admin('POST', '/produtos/pack-novo/arquivar')).status, 200);
    assert.equal((await fetch(`${base}/api/produtos/pack-novo`)).status, 404);
    // Arquivado: a recusa ensina o caminho que funciona, e ele funciona.
    const archived = await admin('DELETE', '/produtos/pack-novo');
    assert.equal(archived.status, 409); assert.match((await archived.json()).motivo, /despublicar/i);
    assert.equal((await (await admin('POST', '/produtos/pack-novo/despublicar')).json()).estado, 'rascunho');
    assert.equal((await admin('DELETE', '/produtos/pack-novo')).status, 200);
    assert.equal((await admin('DELETE', '/produtos/rascunho')).status, 200);
    assert.equal((await admin('GET', '/produtos/rascunho')).status, 404);
  } finally { await close(); }
});

test('importação valida o arquivo inteiro antes de gravar e permite simular', async () => {
  const { admin, close } = await setup({ publish: [] });
  try {
    const broken = await admin('POST', '/produtos/importar', { produtos: [{ ...products[0], id: 'ok-1' }, { id: 'quebrado', tipo: 'aula' }] });
    assert.equal(broken.status, 422); assert.ok((await broken.json()).produtos.quebrado);
    assert.equal((await admin('GET', '/produtos/ok-1')).status, 404);
    const dry = await (await admin('POST', '/produtos/importar', { simular: true, produtos: [{ ...products[0], titulo: 'Novo título' }, { ...products[0], id: 'kit-2' }] })).json();
    assert.deepEqual(dry.plano, [{ id: 'kit-teste', acao: 'atualizar' }, { id: 'kit-2', acao: 'criar' }]);
    assert.equal((await (await admin('GET', '/produtos/kit-teste')).json()).titulo, 'Kit de teste');
  } finally { await close(); }
});

test('sessão de admin por link de e-mail: só ADMIN_EMAILS, papel do e-mail e proteção de origem', async () => {
  const { base, asaas, close } = await setup();
  try {
    assert.equal((await post(base, '/api/admin/sessao/link', { email: 'intruso@example.com' })).status, 202);
    assert.equal(asaas.mails.length, 0);
    assert.equal((await post(base, '/api/admin/sessao/link', { email: 'ed@example.com' })).status, 202);
    assert.deepEqual([asaas.mails.at(-1).from_email, asaas.mails.at(-1).headers], ['rogpLabs <loja@example.com>', [{ 'Reply-To': 'contato@example.com' }, { 'X-Mailin-Tag': 'marca:rogplabs,magic_link' }]]);
    const link = asaas.mails.at(-1).data.link; assert.match(link, /\/admin\/\?entrar=/);
    const token = decodeURIComponent(link.split('entrar=')[1]);
    assert.equal((await post(base, '/api/acesso/entrar', { token })).status, 401);
    const entered = await post(base, '/api/admin/sessao/entrar', { token }, { origin: ORIGIN });
    const cookie = entered.headers.get('set-cookie');
    assert.match(cookie, /labs_admin=.*SameSite=Strict/);
    const session = { cookie: cookie.split(';')[0] };
    const me = await (await fetch(`${base}/api/admin/eu`, { headers: session })).json();
    assert.equal(me.papel, 'editor');
    assert.equal((await fetch(`${base}/api/admin/pedidos`, { headers: session })).status, 403);
    const put = headers => fetch(`${base}/api/admin/produtos/via-cookie`, { method: 'PUT', headers: { ...session, 'content-type': 'application/json', ...headers }, body: JSON.stringify({ ...products[2], id: 'via-cookie' }) });
    assert.equal((await put({})).status, 403);
    assert.equal((await put({ origin: 'https://evil.test' })).status, 403);
    assert.equal((await put({ origin: ORIGIN })).status, 201);
  } finally { await close(); }
});

test('pré-venda: publica sem conteúdo só com data de início e mostra a data na loja', async t => {
  const ctx = await setup();
  t.after(ctx.close);
  const curso = { id: 'curso-teste', tipo: 'curso', titulo: 'Curso teste', resumo: 'Pré-venda do curso de teste', preco: 9990, entregaveis: [], prevenda: { inicio: '' } };
  assert.equal((await ctx.admin('PUT', '/produtos/curso-teste', curso)).status, 201);
  const blocked = await ctx.admin('POST', '/produtos/curso-teste/publicar');
  assert.equal(blocked.status, 422);
  assert.ok((await blocked.json()).campos['prevenda.inicio']);
  assert.equal((await ctx.admin('PUT', '/produtos/curso-teste', { ...curso, prevenda: { inicio: '27/12' } })).status, 422);
  assert.equal((await ctx.admin('PUT', '/produtos/curso-teste', { ...curso, prevenda: { inicio: '2027-01-15' } })).status, 200);
  assert.equal((await ctx.admin('POST', '/produtos/curso-teste/publicar')).status, 200);
  const publico = await (await fetch(`${ctx.base}/api/produtos/curso-teste`)).json();
  assert.deepEqual(publico.prevenda ?? publico.produto?.prevenda, { inicio: '2027-01-15' });
});

test('lançamento: os três cursos do catálogo entram e são publicados com a data oficial', async t => {
  const ctx = await setup();
  t.after(ctx.close);
  const { produtos } = JSON.parse(await readFile(new URL('../../db/seeds/produtos.json', import.meta.url), 'utf8'));
  const { prevenda } = JSON.parse(await readFile(new URL('../../config/lancamento.json', import.meta.url), 'utf8'));
  assert.equal(prevenda.length, 3);
  assert.equal((await ctx.admin('POST', '/produtos/importar', { produtos })).status, 200);
  for (const id of prevenda) {
    assert.equal((await ctx.admin('POST', `/produtos/${id}/publicar`)).status, 200, id);
    const curso = await (await fetch(`${ctx.base}/api/produtos/${id}`)).json();
    const publico = curso.produto ?? curso;
    assert.equal(publico.preco, 9990);
    assert.deepEqual(publico.prevenda, { inicio: '2027-01-11' });
  }
});

test('produto com pedido não é apagado em nenhum estado e a recusa não manda repetir o que já foi feito', async t => {
  const lab = await setup(); t.after(lab.close);
  await lab.app.storage.create('orders', { id: crypto.randomUUID(), produto: 'kit-teste', estado: 'pago', email: 'a@example.com' });
  const refusal = async () => { const response = await lab.admin('DELETE', '/produtos/kit-teste'); assert.equal(response.status, 409); return (await response.json()).motivo; };
  assert.match(await refusal(), /Use arquivar/);
  await lab.admin('POST', '/produtos/kit-teste/arquivar');
  const archived = await refusal(); assert.match(archived, /tem pedidos/); assert.doesNotMatch(archived, /use arquivar/i);
});

test('importação grava tudo ou nada, também quando o erro só aparece no produto publicado, e audita o que gravou', async t => {
  const lab = await setup(); t.after(lab.close);
  const { admin, app } = lab, audits = async () => (await app.storage.all('audit')).filter(item => item.acao === 'produto.importar').length;
  const before = await audits();
  const fresh = { ...products[0], id: 'novo-1' };
  // kit-teste está publicado: sem conteúdo ele não pode ficar no ar. O item é válido no formato, mas não pode ser gravado.
  const emptied = { ...products[0], conteudo: {} };
  for (const simular of [true, false]) {
    const response = await admin('POST', '/produtos/importar', { simular, produtos: [fresh, emptied] });
    assert.equal(response.status, 422); assert.ok((await response.json()).produtos['kit-teste'].conteudo);
  }
  assert.equal((await admin('GET', '/produtos/novo-1')).status, 404); assert.equal(await audits(), before);
  // Ids iguais depois de tirar os espaços também são repetidos.
  assert.equal((await admin('POST', '/produtos/importar', { produtos: [fresh, { ...fresh, id: ' novo-1' }] })).status, 422);
  // Falha de disco no segundo item desfaz o primeiro, criado ou atualizado.
  const save = app.storage.save.bind(app.storage);
  app.storage.save = async (kind, record) => { if (record.id === 'novo-1') throw new Error('disco cheio'); return save(kind, record); };
  assert.equal((await admin('POST', '/produtos/importar', { produtos: [{ ...products[0], titulo: 'Título trocado' }, { ...fresh, id: 'novo-0' }, fresh] })).status, 500);
  app.storage.save = save;
  assert.equal((await app.storage.get('products', 'kit-teste')).titulo, 'Kit de teste'); assert.equal(await app.storage.get('products', 'novo-0'), null);
  assert.equal((await (await admin('GET', '/produtos/kit-teste')).json()).titulo, 'Kit de teste'); assert.equal((await admin('GET', '/produtos/novo-0')).status, 404);
  assert.equal(await audits(), before);
  assert.equal((await admin('POST', '/produtos/importar', { produtos: [fresh, { ...products[0], titulo: 'Título trocado' }] })).status, 200);
  const [last] = (await app.storage.all('audit')).filter(item => item.acao === 'produto.importar').sort((a, b) => b.em.localeCompare(a.em));
  assert.equal(last.alvo, 'novo-1,kit-teste'); assert.equal(await audits(), before + 1);
});

test('fora da produção toda página pede para não ser indexada; em produção nada muda', async t => {
  for (const [origin, expected] of [[ORIGIN, 'noindex, nofollow'], ['https://rogplabs.rogpe.tech', null]]) {
    const root = await mkdtemp(join(tmpdir(), 'labs-robots-')); t.after(() => rm(root, { recursive: true, force: true }));
    await writeFile(join(root, 'index.html'), 'início'); await writeFile(join(root, '404.html'), '404');
    await mkdir(join(root, 'radar')); await writeFile(join(root, 'radar', 'index.html'), 'radar');
    const lab = await setup({ root, env: { PUBLIC_ORIGIN: origin } }); t.after(lab.close);
    for (const path of ['/', '/radar/', '/radar', '/nao-existe']) assert.equal((await fetch(lab.base + path, { redirect: 'manual' })).headers.get('x-robots-tag'), expected, `${origin}${path}`);
  }
});
