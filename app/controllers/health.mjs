// GET /healthz: usado pelo health check do contêiner. Mostra o que está ligado, sem expor valores.
export default ({ config, access, refundMailer, alertMailer, asaas, openMethods, paymentMethods, newsletter }) => ({
  async show({ json }) {
    // metodos: o que o público pode usar agora. Com a venda só para a equipe fica vazio, e metodosEquipe mostra o que está ligado.
    const [metodos, ligados] = [await paymentMethods(), await openMethods()];
    const pay = config.payments.enabled;
    return json(200, {
      status: 'ok', brand: 'rogpLabs', crm: Boolean(config.crm.apiKey), gateway: Boolean(config.gateway.key),
      fila: { listmonk: Boolean(newsletter.waitlist), whatsapp: Boolean(config.waitlist.whatsappNumber), whatsappAutomatico: Boolean(config.chatwoot.secret && config.chatwoot.inboxId) },
      recursos: { pagamento: metodos.length > 0, metodos, vendaPara: config.salesTo, ...(config.salesTo === 'equipe' && { metodosEquipe: ligados }), emissor: pay ? 'rogp-pay' : asaas ? 'asaas' : null, sandbox: pay ? config.payments.environment !== 'production' : Boolean(asaas?.sandbox), acesso: access.enabled, email: access.canEmail, emailReembolso: Boolean(refundMailer), emailEquipe: Boolean(alertMailer), admin: config.admin.token.length >= 32 || config.admin.emails.size > 0 },
    });
  },
});
