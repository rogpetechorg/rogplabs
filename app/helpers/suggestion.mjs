// Formatos e links do pedido de teste. O navegador e o servidor usam a mesma regra, por isso nada aqui depende do Node.
export const FORMATS = { video: 'Vídeo', texto: 'Texto', aovivo: 'Ao vivo', qualquer: 'Tanto faz' };
export const MAX_LINKS = 5;

// Endereço http(s) normalizado, ou null. Sem protocolo, assume https.
export function safeLink(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw || raw.length > 500) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
