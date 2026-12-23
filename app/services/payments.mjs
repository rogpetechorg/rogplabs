import { createHmac } from 'node:crypto';
import { safeEqual } from '../../lib/tokens.mjs';

export function verifyPaymentEvent(secret, raw, timestamp, signature, now = Math.floor(Date.now() / 1000)) {
  if (!secret || secret.length < 32 || !/^[0-9]{1,15}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(raw).digest('hex');
  return safeEqual(signature, `v1=${expected}`);
}

export function paymentsClient({ baseUrl, token, webhookSecret }, request = fetch) {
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

  return {
    customer: (ref, buyer) => call(`/v1/customers/${ref}`, 'PUT', { name: buyer.nome, tax_id: buyer.cpfCnpj }),
    issue: order => call('/v1/charges', 'POST', {
      order_id: order.id, amount_cents: order.valor, currency: 'BRL',
      method: order.metodo === 'pix' ? 'pix' : 'credit_card',
      customer_ref: order.customerRef, due_date: order.dueDate,
    }, `rogplabs-${order.id}`),
    charge: id => call(`/v1/charges/${id}`, 'GET'),
  };
}
