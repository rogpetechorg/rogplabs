// GET /healthz: usado pelo health check do contêiner. Mostra o que está ligado, sem expor valores.
export default ({ config, access, asaas, newsletter }) => ({
  async show({ json }) {
    return json(200, {
      status: 'ok', brand: 'rogpLabs', crm: Boolean(config.crm.apiKey), gateway: Boolean(config.gateway.key),
      fila: { listmonk: Boolean(newsletter.waitlist), whatsapp: Boolean(config.waitlist.whatsappNumber), whatsappAutomatico: Boolean(config.chatwoot.secret && config.chatwoot.inboxId) },
      recursos: { pagamento: Boolean(asaas), sandbox: Boolean(asaas?.sandbox), acesso: access.enabled, email: access.canEmail, admin: config.admin.token.length >= 32 || config.admin.emails.size > 0 },
    });
  },
});
