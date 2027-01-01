// Entrada sem senha: link de uso único por e-mail (30 min) que abre uma sessão por cookie.
// Escopos de sessão: "conta" (cliente, tudo o que comprou), "pedido" (só o produto comprado neste navegador)
// e "admin" (administração, papel vindo de ADMIN_EMAILS).
import { signer, keyFor } from '../../lib/tokens.mjs';
import { readCookie, cookie } from '../../lib/http/respond.mjs';

export const LINK_MINUTES = 30;
const SESSIONS = {
  conta: { cookie: 'labs_acesso', hours: 30 * 24, sameSite: 'Lax' },
  pedido: { cookie: 'labs_acesso', hours: 12, sameSite: 'Lax' },
  admin: { cookie: 'labs_admin', hours: 12, sameSite: 'Strict' },
};

export function createAccess({ config, store, mailer }) {
  const tokens = signer(config.access.secret);
  const linkPath = { conta: '/acesso/', admin: '/admin/' };
  return {
    enabled: Boolean(tokens),
    canEmail: Boolean(tokens && mailer),
    async sendLink(email, { para = 'conta', titulo, desistencia, conservative = false } = {}) {
      if (!tokens || !mailer) return false;
      const token = tokens.sign({ k: `link-${para}`, e: email, n: crypto.randomUUID(), x: Date.now() + LINK_MINUTES * 60000 });
      return mailer.send(email, {
        link: `${config.publicOrigin}${linkPath[para]}?entrar=${encodeURIComponent(token)}`,
        titulo: titulo || (para === 'admin' ? 'a administração do rogpLabs' : 'seus recursos'),
        validade: `${LINK_MINUTES} minutos`, ...(desistencia && { desistencia }),
      }, { conservative });
    },
    // Consome o link (uma vez) e devolve o cabeçalho Set-Cookie da sessão.
    async redeem(token, para = 'conta') {
      const payload = tokens?.verify(token, `link-${para}`);
      if (!payload) return { error: 'link_invalido' };
      if (!await store.create('links', { id: keyFor('link', payload.n), usedAt: new Date().toISOString() })) return { error: 'link_usado' };
      return { email: payload.e, setCookie: this.issue(para, { e: payload.e }) };
    },
    issue(kind, claims) {
      const spec = SESSIONS[kind];
      const value = tokens.sign({ ...claims, k: kind, x: Date.now() + spec.hours * 3600000 });
      return cookie(spec.cookie, value, { maxAge: spec.hours * 3600, secure: config.secureCookies, sameSite: spec.sameSite });
    },
    clear(kind) { const spec = SESSIONS[kind]; return cookie(spec.cookie, '', { maxAge: 0, secure: config.secureCookies, sameSite: spec.sameSite }); },
    customer(req) {
      if (!tokens) return null;
      const value = readCookie(req, 'labs_acesso');
      return tokens.verify(value, 'conta') || tokens.verify(value, 'pedido');
    },
    admin(req) { return tokens?.verify(readCookie(req, 'labs_admin'), 'admin') || null; },
  };
}
