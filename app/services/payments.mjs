import { createHmac } from 'node:crypto';
import { safeEqual } from '../../lib/tokens.mjs';

const reference = /^[A-Za-z0-9_-]{1,128}$/;
// Criar cliente e cobrança depende do Asaas e pode demorar. Consultas leem só o banco do Pay.
export const WRITE_TIMEOUT_MS = 35000;
const READ_TIMEOUT_MS = 8000;
const environments = new Set(['development', 'test', 'sandbox', 'production']);

export function verifyPaymentEvent(secret, raw, timestamp, signature, now = Math.floor(Date.now() / 1000)) {
  if (!secret || secret.length < 32 || !/^[0-9]{1,15}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(raw).digest('hex');
  return safeEqual(signature, `v1=${expected}`);
}

export function paymentsClient({ baseUrl, token, webhookSecret, productRef, environment, accountRef }, request = fetch) {
  let base;
  try { base = new URL(baseUrl); } catch { return null; }
  const loopback = ['127.0.0.1', '[::1]', 'localhost'].includes(base.hostname);
  if (!token || webhookSecret.length < 32 || base.username || base.password || base.search || base.hash ||
    base.pathname !== '/' || !(base.protocol === 'https:' || (loopback && base.protocol === 'http:'))) return null;

  // Limite por minuto do Pay. Só o 429 com o código dele prova que nada foi gravado nem cobrado.
  // Até o prazo do Retry-After, a loja responde a mesma recusa sem chamar o Pay.
  let pausedUntil = 0;
  const refused = () => ({ status: 429, data: null, limited: true, retryAfter: Math.max(1, Math.ceil((pausedUntil - Date.now()) / 1000)) });

  async function call(path, method, { body, key, timeout = READ_TIMEOUT_MS } = {}) {
    if (Date.now() < pausedUntil) return refused();
    try {
      const response = await request(new URL(path, base).href, {
        method, redirect: 'error', signal: AbortSignal.timeout(timeout),
        headers: {
          authorization: `Bearer ${token}`,
          ...(body && { 'content-type': 'application/json' }),
          ...(key && { 'idempotency-key': key }),
        },
        body: body && JSON.stringify(body),
      });
      const data = await response.json().catch(() => null);
      if (response.status === 429 && data?.code === 'rate_limited') {
        const seconds = Number(response.headers.get('retry-after'));
        pausedUntil = Date.now() + (Number.isInteger(seconds) && seconds > 0 ? Math.min(seconds, 60) : 60) * 1000;
        return refused();
      }
      return { status: response.status, data };
    } catch { return { status: 0, data: null }; }
  }

  const origin = base.origin;
  const identity = reference.test(productRef ?? '') && environments.has(environment) && reference.test(accountRef ?? '')
    ? { origin, productRef, environment, accountRef } : null;
  return {
    origin, identity,
    account: () => call('/v1/account', 'GET'),
    customer(ref, buyer, expectedAccount) {
      if (typeof ref !== 'string' || !reference.test(ref)) return { status: 0, data: null };
      return call(`/v1/customers/${ref}`, 'PUT', { timeout: WRITE_TIMEOUT_MS, body: {
        name: buyer.nome, tax_id: buyer.cpfCnpj, expected_account_ref: expectedAccount,
      } });
    },
    issue: ({ key, body }) => call('/v1/charges', 'POST', { body, key, timeout: WRITE_TIMEOUT_MS }),
    verify: ({ key, body }) => call(`/v1/charges/${body.order_id}/verify`, 'POST', { body, key }),
    charge: id => call(`/v1/charges/${id}`, 'GET'),
  };
}
