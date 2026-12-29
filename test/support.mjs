// Ambiente de teste da loja: app real, Asaas e Listmonk simulados, produtos cadastrados pela API de admin.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../config/application.mjs';

export const ORIGIN = 'https://labs-stage.test';
export const ADMIN_TOKEN = 'a'.repeat(40);

export const products = [
  { id: 'kit-teste', tipo: 'kit', titulo: 'Kit de teste', resumo: 'Resumo do kit de teste', preco: 3900, entregaveis: [], conteudo: { prompts: [{ titulo: 'P1', texto: 'texto' }], arquivos: [{ titulo: 'Skill', arquivo: 'skill.zip' }] } },
  { id: 'aula-livre', tipo: 'aula', titulo: 'Aula livre', resumo: 'Resumo da aula livre', preco: 0, entregaveis: [], conteudo: { aulas: [{ titulo: 'Aula 1', video: 'dQw4w9WgXcQ' }] } },
  { id: 'rascunho', tipo: 'kit', titulo: 'Rascunho', resumo: 'Ainda em preparação', preco: 1000, entregaveis: [] },
];

export async function setup({ env = {}, publish = ['kit-teste', 'aula-livre'], handle, root, port = 0 } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'labs-'));
  await writeFile(join(dir, '404.html'), '404');
  const asaas = { status: 'PENDING', charges: 0, mails: [], webhooks: [] };
  const request = async (url, init = {}) => {
    const handled = await handle?.(url, init);
    if (handled) return handled;
    if (url.includes('/customers?')) return Response.json({ data: [] });
    if (url.endsWith('/customers')) return Response.json({ id: 'cus_1' });
    if (url.endsWith('/payments')) { asaas.charges++; asaas.reference = JSON.parse(init.body).externalReference; return Response.json({ id: 'pay_1', invoiceUrl: 'https://sandbox.asaas.com/i/pay_1', status: 'PENDING' }); }
    if (url.endsWith('/pixQrCode')) return Response.json({ payload: '000201PIX', encodedImage: 'iVBOR', expirationDate: '2026-12-22 23:59:59' });
    if (url.includes('/payments/pay_1')) return Response.json({ id: 'pay_1', status: asaas.status });
    if (url.endsWith('/api/tx')) { asaas.mails.push(JSON.parse(init.body)); return Response.json({ data: true }); }
    return new Response('{}', { status: 404 });
  };
  const config = { PUBLIC_ORIGIN: ORIGIN, ADMIN_TOKEN, ADMIN_EMAILS: 'chefe@example.com:admin,ed@example.com:editor', ASAAS_API_KEY: 'k', ASAAS_BASE_URL: 'https://api-sandbox.asaas.com/v3', ASAAS_WEBHOOK_TOKEN: 'w'.repeat(32), ACCESS_SECRET: 's'.repeat(40), ACCESS_MAIL_BASE_URL: 'http://listmonk', ACCESS_MAIL_CREDENTIALS: 'u:p', ACCESS_MAIL_TEMPLATE_ID: '7', ACCESS_MAIL_FROM: 'rogpLabs <loja@example.com>', ACCESS_MAIL_REPLY_TO: 'contato@example.com', RECURSOS_RASCUNHOS: 'false', ...env };
  const app = await createApp({ root: root ?? dir, dataDir: join(dir, 'data'), config, request });
  await new Promise(r => app.server.listen(port, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const admin = (method, path, body, headers = {}) => fetch(`${base}/api/admin${path}`, { method, headers: { authorization: `Bearer ${ADMIN_TOKEN}`, ...(body !== undefined && !(body instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}), ...headers }, body: body instanceof Uint8Array ? body : body === undefined ? undefined : JSON.stringify(body) });
  const imported = await admin('POST', '/produtos/importar', { produtos: products });
  if (!imported.ok) throw new Error(`seed: ${imported.status} ${await imported.text()}`);
  await admin('PUT', '/produtos/kit-teste/arquivos/skill.zip', new TextEncoder().encode('ZIPDATA'), { 'content-type': 'application/octet-stream' });
  for (const id of publish) { const r = await admin('POST', `/produtos/${id}/publicar`); if (!r.ok) throw new Error(`publish ${id}: ${await r.text()}`); }
  const close = async () => { app.server.close(); await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }); };
  return { dir, app, base, asaas, config, admin, close, request };
}

export const post = (base, path, body, extra = {}) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) });

// Espera a condição, e não um tempo fixo: a máquina carregada demora mais. Sem ela, o teste segue e a conferência falha.
export async function until(ready, limit = 10000) {
  for (const end = Date.now() + limit; !(await ready()) && Date.now() < end;) await new Promise(r => setTimeout(r, 20));
}
