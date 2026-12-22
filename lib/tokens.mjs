// Tokens assinados (HMAC), chaves estáveis e segredos. Usado por sessões, links de entrada e chaves de API.
import { createHmac, createHash, timingSafeEqual, randomBytes } from 'node:crypto';

const b64 = value => Buffer.from(value).toString('base64url');

export function signer(secret) {
  if (!secret || secret.length < 32) return null;
  const mac = value => createHmac('sha256', secret).update(value).digest('base64url');
  return {
    sign(payload) { const body = b64(JSON.stringify(payload)); return `${body}.${mac(body)}`; },
    verify(token, kind) {
      const [body, sig] = String(token || '').split('.');
      if (!body || !sig || !safeEqual(mac(body), sig)) return null;
      try { const payload = JSON.parse(Buffer.from(body, 'base64url').toString()); return payload.k === kind && payload.x > Date.now() ? payload : null; } catch { return null; }
    },
  };
}

export function safeEqual(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); }

// Chave determinística no formato UUID exigido pelo Store (ex.: uma ficha de acessos por e-mail).
export function keyFor(scope, value) {
  const bytes = createHash('sha256').update(`${scope}:${value}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const h = bytes.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const hashSecret = secret => createHash('sha256').update(String(secret)).digest('hex');
export const newSecret = (bytes = 32) => randomBytes(bytes).toString('base64url');
export const maskEmail = email => email.replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + '•'.repeat(Math.min(b.length, 6)) + c);
