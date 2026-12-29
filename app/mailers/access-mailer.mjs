// E-mail transacional pelo Listmonk (/api/tx). Envia os links de entrada (cliente e administração) e o aviso de reembolso,
// cada um com o seu modelo. O Listmonk atende várias marcas: sem ACCESS_MAIL_FROM, a loja não envia,
// para o e-mail nunca sair com o remetente padrão dele.
// Os modelos ficam em app/mailers/*.html e são instalados com `pnpm labs email instalar`.
export function accessMailer({ baseUrl, credentials, templateId, from, replyTo }, request = fetch) {
  if (!from || !baseUrl || !credentials || !Number.isSafeInteger(templateId) || templateId < 1) return null;
  const headers = { authorization: `Basic ${Buffer.from(credentials).toString('base64')}`, 'content-type': 'application/json' };
  const post = (path, body) => request(baseUrl + path, { method: 'POST', headers, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(8000) });
  return {
    async send(email, data, { conservative = false } = {}) {
      const tx = () => post('/api/tx', { subscriber_email: email, template_id: templateId, data, content_type: 'html', from_email: from, ...(replyTo && { headers: [{ 'Reply-To': replyTo }] }) });
      const first = await tx();
      if (first.ok) return true;
      if (conservative && first.status >= 500) throw new Error('entrega_incerta');
      if (conservative && ![400, 404].includes(first.status)) return false;
      // O Listmonk só envia para inscritos existentes. Cria o contato sem lista, sem assinatura de newsletter.
      const created = await post('/api/subscribers', { email, name: email, status: 'enabled', lists: [] });
      if (!created.ok && created.status !== 409) return false;
      const sent = await tx();
      if (conservative && sent.status >= 500) throw new Error('entrega_incerta');
      return sent.ok;
    },
  };
}
