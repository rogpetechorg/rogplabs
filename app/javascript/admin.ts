// Tela /admin: cliente fino da API /api/admin. Sem estado próprio além do que a API devolve.
// biome-ignore lint/suspicious/noExplicitAny: respostas JSON da API de admin, validadas no servidor.
type Json = any;
const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Elemento ausente: ${sel}`);
  return el;
};
class ApiError extends Error {
  constructor(message: string, readonly data: Json = {}) { super(message); }
}
const permissions = new Set<string>();
const status = $('[data-status]');
const say = (text: string, erro = false) => { status.textContent = text; status.classList.toggle('erro', erro); };
const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const cell = (row: HTMLTableRowElement, value: unknown) => { const td = row.insertCell(); td.textContent = String(value ?? ''); return td; };

async function api(method: string, path: string, body?: unknown) {
  const binary = body instanceof Blob;
  const response = await fetch(`/api/admin${path}`, { method, credentials: 'same-origin', headers: body === undefined ? {} : { 'content-type': binary ? 'application/octet-stream' : 'application/json' }, body: body === undefined ? undefined : binary ? body as Blob : JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error || `HTTP ${response.status}`, data);
  return data as Json;
}
const flatten = (value: unknown): string[] => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.entries(value).flatMap(([k, v]) => flatten(v).map((m) => /^[a-z_]+$/.test(k) && !k.includes('_') ? m : `${k}: ${m}`)) : [];
const explain = (error: unknown) => {
  const data = error instanceof ApiError ? error.data : {};
  say(flatten(data.campos ?? data.produtos ?? data.motivo).join(' · ') || `Não foi possível concluir (${error instanceof Error ? error.message : 'erro'})`, true);
};

function show(view: 'entrar' | 'painel') { for (const el of document.querySelectorAll<HTMLElement>('[data-view]')) el.hidden = el.dataset.view !== view; }

async function produtos() {
  const { produtos } = await api('GET', '/produtos');
  const body = $('[data-produtos]'); body.replaceChildren();
  for (const p of produtos) {
    const row = body.insertRow();
    for (const v of [p.id, p.titulo, p.tipo, brl(p.preco), p.estado, p.versao]) cell(row, v);
    const actions = cell(row, '');
    const add = (label: string, run: () => Promise<unknown>) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => run().then(() => { say(`${label}: ${p.id}`); return produtos(); }).catch(explain); actions.append(b, ' '); };
    if (permissions.has('produtos:escrever')) add('Editar', async () => { const full = await api('GET', `/produtos/${p.id}`); const { versao, criadoEm, atualizadoEm, publicadoEm, estado, arquivosEnviados, ...editable } = full; $<HTMLTextAreaElement>('[data-editor]').value = JSON.stringify(editable, null, 2); $<HTMLTextAreaElement>('[data-editor]').dataset.versao = versao; say(`Editando ${p.id} (versão ${versao}). Arquivos enviados: ${arquivosEnviados.join(', ') || 'nenhum'}`); });
    if (permissions.has('produtos:publicar') && p.estado !== 'publicado') add('Publicar', () => api('POST', `/produtos/${p.id}/publicar`));
    if (permissions.has('produtos:publicar') && p.estado === 'publicado') add('Despublicar', () => api('POST', `/produtos/${p.id}/despublicar`));
    if (permissions.has('produtos:publicar') && p.estado !== 'arquivado') add('Arquivar', () => api('POST', `/produtos/${p.id}/arquivar`));
    if (permissions.has('produtos:escrever') && p.estado === 'rascunho') add('Apagar', async () => { if (confirm(`Apagar ${p.id}?`)) await api('DELETE', `/produtos/${p.id}`); });
  }
}

async function pedidos() {
  const { pedidos } = await api('GET', '/pedidos');
  const body = $('[data-pedidos]'); body.replaceChildren();
  for (const o of pedidos) { const row = body.insertRow(); for (const v of [new Date(o.createdAt).toLocaleString('pt-BR'), o.produto, o.email, o.metodo, brl(o.valor), o.estado]) cell(row, v); }
}
async function chaves() {
  const { chaves } = await api('GET', '/chaves');
  const body = $('[data-chaves]'); body.replaceChildren();
  for (const k of chaves) {
    const row = body.insertRow(); for (const v of [k.nome, k.papel, k.ultimoUso ? new Date(k.ultimoUso).toLocaleString('pt-BR') : 'nunca', k.revogadaEm ? 'revogada' : 'ativa']) cell(row, v);
    const td = cell(row, ''); if (!k.revogadaEm) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Revogar'; b.onclick = () => api('DELETE', `/chaves/${k.id}`).then(chaves).catch(explain); td.append(b); }
  }
}
async function auditoria() {
  const { registros } = await api('GET', '/auditoria');
  const body = $('[data-auditoria]'); body.replaceChildren();
  for (const r of registros) { const row = body.insertRow(); for (const v of [new Date(r.em).toLocaleString('pt-BR'), r.quem, r.acao, r.alvo]) cell(row, v); }
}
const loaders: Record<string, () => Promise<void>> = { produtos, pedidos, chaves, auditoria };

for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-tab]')) tab.addEventListener('click', () => {
  for (const t of document.querySelectorAll<HTMLButtonElement>('[data-tab]')) t.setAttribute('aria-current', String(t === tab));
  for (const p of document.querySelectorAll<HTMLElement>('[data-panel]')) p.hidden = p.dataset.panel !== tab.dataset.tab;
  loaders[tab.dataset.tab ?? 'produtos']().catch(explain);
});

$('[data-salvar]').addEventListener('click', async () => {
  const editor = $<HTMLTextAreaElement>('[data-editor]');
  let product: Json; try { product = JSON.parse(editor.value); } catch { return say('JSON inválido no editor', true); }
  try {
    const response = await fetch(`/api/admin/produtos/${encodeURIComponent(product.id)}`, { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json', ...(editor.dataset.versao ? { 'if-match': editor.dataset.versao } : {}) }, body: JSON.stringify(product) });
    const data = await response.json();
    if (!response.ok) throw new ApiError(data.error, data);
    editor.dataset.versao = data.versao; say(`Salvo: ${data.id}, versão ${data.versao}`); await produtos();
  } catch (error) { explain(error); }
});
$<HTMLInputElement>('[data-upload]').addEventListener('change', async (event) => {
  const file = (event.target as HTMLInputElement).files?.[0]; if (!file) return;
  let id = ''; try { id = JSON.parse($<HTMLTextAreaElement>('[data-editor]').value).id; } catch { /* sem produto */ }
  if (!id) return say('Abra um produto no editor antes de enviar o arquivo', true);
  say(`Enviando ${file.name}…`);
  api('PUT', `/produtos/${id}/arquivos/${encodeURIComponent(file.name)}`, file).then((r) => say(`Arquivo ${r.arquivo} enviado (${r.bytes} bytes). Liste-o em conteudo.arquivos para o cliente ver.`)).catch(explain);
});
async function importar(simular: boolean) {
  const file = $<HTMLInputElement>('[data-import-file]').files?.[0]; if (!file) return say('Escolha o arquivo JSON', true);
  let data: Json; try { data = JSON.parse(await file.text()); } catch { return say('O arquivo não é JSON válido', true); }
  const body = Array.isArray(data) ? { produtos: data } : data;
  api('POST', '/produtos/importar', { ...body, simular }).then((r) => { say(simular ? `Simulação: ${r.plano.map((p: Json) => `${p.id} (${p.acao})`).join(', ')}` : `Importados: ${r.importados.length}`); if (!simular) void produtos(); }).catch(explain);
}
$('[data-simular]').addEventListener('click', () => importar(true));
$('[data-importar]').addEventListener('click', () => importar(false));

$<HTMLFormElement>('[data-acesso-form]').addEventListener('submit', (event) => {
  event.preventDefault();
  const action = ((event as SubmitEvent).submitter as HTMLButtonElement).value;
  const data = Object.fromEntries(new FormData(event.target as HTMLFormElement));
  api('POST', `/acessos/${action}`, data).then((r) => say(`${action}: ${JSON.stringify(r)}`)).catch(explain);
});
$<HTMLFormElement>('[data-chave-form]').addEventListener('submit', (event) => {
  event.preventDefault();
  api('POST', '/chaves', Object.fromEntries(new FormData(event.target as HTMLFormElement))).then((r) => { const pre = $('[data-chave-nova]'); pre.hidden = false; pre.textContent = `Guarde agora, ela não aparece de novo:\n${r.chave}`; return chaves(); }).catch(explain);
});
$<HTMLFormElement>('[data-link-form]').addEventListener('submit', (event) => {
  event.preventDefault();
  const email = new FormData(event.target as HTMLFormElement).get('email');
  fetch('/api/admin/sessao/link', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) })
    .then((r) => say(r.status === 202 ? 'Se o e-mail estiver autorizado, o link chega em instantes' : 'Não foi possível enviar agora', r.status !== 202));
});
$('[data-sair]').addEventListener('click', async () => { await fetch('/api/admin/sessao/sair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); location.reload(); });

async function start() {
  const params = new URLSearchParams(location.search);
  const token = params.get('entrar');
  if (token) {
    history.replaceState(null, '', '/admin/');
    const r = await fetch('/api/admin/sessao/entrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
    if (!r.ok) { show('entrar'); return say('Link inválido, expirado ou já usado. Peça outro', true); }
  }
  try {
    const me = await api('GET', '/eu');
    $('[data-who]').textContent = `${me.nome} · ${me.papel}`; $('[data-sair]').hidden = false;
    for (const permission of me.permissoes) permissions.add(permission);
    for (const block of document.querySelectorAll<HTMLElement>('[data-permission]')) {
      block.hidden = !permissions.has(block.dataset.permission ?? '');
    }
    const needs: Record<string, string> = { pedidos: 'pedidos:ler', chaves: 'chaves:gerir', auditoria: 'auditoria:ler' };
    for (const t of document.querySelectorAll<HTMLButtonElement>('[data-tab]')) { const need = needs[t.dataset.tab ?? '']; if (need && !me.permissoes.includes(need)) t.hidden = true; }
    show('painel'); say(''); await produtos();
  } catch { show('entrar'); say(''); }
}
void start();
