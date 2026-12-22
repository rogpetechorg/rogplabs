// Cliente da API de administração. Endereço em LABS_URL, chave em LABS_TOKEN.
import { env, fail, need, print } from './console.mjs';
import { APPS } from './dokploy.mjs';

export const labsUrl = (env.LABS_URL || APPS.producao.origin).replace(/\/$/, '');
export async function api(method, path, body, headers = {}) {
  const token = need(env.LABS_TOKEN, 'defina LABS_TOKEN (ADMIN_TOKEN ou uma chave criada com `labs chaves criar`)');
  const binary = body instanceof Uint8Array;
  const response = await fetch(`${labsUrl}/api/admin${path}`, {
    method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': binary ? 'application/octet-stream' : 'application/json' }), ...headers },
    body: body === undefined ? undefined : binary ? body : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { print(data); fail(`HTTP ${response.status} em ${method} ${path}`); }
  return data;
}
