// E-mail transacional pelo Listmonk (/api/tx). Envia os links de entrada (cliente e administração).
// O modelo do e-mail fica em app/mailers/access-mailer.html e é instalado com `pnpm labs email instalar`.
export function accessMailer({ baseUrl, credentials, templateId }, request = fetch) {
  if (!baseUrl || !credentials || !Number.isSafeInteger(templateId) || templateId < 1) return null;
  const headers = { authorization: `Basic ${Buffer.from(credentials).toString('base64')}`, 'content-type': 'application/json' };
  const post = (path, body) => request(baseUrl + path, { method: 'POST', headers, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(8000) });
  return {
    async send(email, data) {
      const tx = () => post('/api/tx', { subscriber_email: email, template_id: templateId, data, content_type: 'html' });
      if ((await tx()).ok) return true;
      // O Listmonk só envia para inscritos existentes. Cria o contato sem lista, sem assinatura de newsletter.
      const created = await post('/api/subscribers', { email, name: email, status: 'enabled', lists: [] });
      if (!created.ok && created.status !== 409) return false;
      return (await tx()).ok;
    },
  };
}
