// Leitura de requisição e escrita de resposta. Todas as respostas passam pelos cabeçalhos de segurança.
export const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src https://www.youtube-nocookie.com; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
};

export class HttpError extends Error {
  constructor(status, code, extra) { super(code); this.status = status; this.code = code; this.extra = extra; }
}

export function json(res, status, data, headers = {}) {
  res.writeHead(status, { ...SECURITY_HEADERS, 'content-type': 'application/json', 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}

export async function readRaw(req, max) {
  let size = 0; const chunks = [];
  for await (const chunk of req) { size += chunk.length; if (size > max) throw new HttpError(413, 'too_large'); chunks.push(chunk); }
  return Buffer.concat(chunks);
}

export async function readJson(req, max = 16384) {
  const raw = (await readRaw(req, max)).toString();
  try { return JSON.parse(raw || '{}'); } catch { throw new HttpError(400, 'bad_request'); }
}

export function readCookie(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) { const [k, ...v] = part.trim().split('='); if (k === name) return v.join('='); }
  return '';
}

export function cookie(name, value, { maxAge, secure, sameSite = 'Lax', httpOnly = true }) {
  return `${name}=${value}; Path=/${httpOnly ? '; HttpOnly' : ''}; SameSite=${sameSite}; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function clientAddress(req, trustProxy) {
  return trustProxy ? String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim() : req.socket.remoteAddress;
}
