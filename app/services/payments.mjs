import { createHmac } from 'node:crypto';
import { safeEqual } from '../../lib/tokens.mjs';

const reference = /^[A-Za-z0-9_-]{1,128}$/;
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

  async function call(path, method, body, key) {
    try {
      const response = await request(new URL(path, base).href, {
        method, redirect: 'error', signal: AbortSignal.timeout(8000),
        headers: {
          authorization: `Bearer ${token}`,
          ...(body && { 'content-type': 'application/json' }),
          ...(key && { 'idempotency-key': key }),
        },
        body: body && JSON.stringify(body),
      });
      return { status: response.status, data: await response.json().catch(() => null) };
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
      return call(`/v1/customers/${ref}`, 'PUT', {
        name: buyer.nome, tax_id: buyer.cpfCnpj, expected_account_ref: expectedAccount,
      });
    },
    issue: ({ key, body }) => call('/v1/charges', 'POST', body, key),
    verify: ({ key, body }) => call(`/v1/charges/${body.order_id}/verify`, 'POST', body, key),
    charge: id => call(`/v1/charges/${id}`, 'GET'),
  };
}
