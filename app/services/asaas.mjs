// Cliente mínimo da API v3 do Asaas: cliente, cobrança Pix ou cartão (página do Asaas), consulta e webhooks.
export function asaasClient({ apiKey: key, baseUrl: base }, request = fetch) {
  if (!key) return null;
  async function call(path, body, method = body === undefined ? 'GET' : 'POST') {
    const response = await request(base + path, {
      method,
      headers: { access_token: key, 'content-type': 'application/json', 'user-agent': 'rogplabs-recursos' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error('asaas_error'); error.status = response.status; error.detail = data?.errors?.[0]?.code; throw error; }
    return data;
  }
  return {
    sandbox: base.includes('sandbox'),
    async customer({ name, email, cpfCnpj }) {
      const found = await call(`/customers?cpfCnpj=${encodeURIComponent(cpfCnpj)}&limit=1`);
      if (found.data?.[0]?.id) return found.data[0].id;
      return (await call('/customers', { name, email, cpfCnpj, notificationDisabled: true })).id;
    },
    async charge({ customer, metodo, centavos, descricao, pedido, vencimento }) {
      return call('/payments', { customer, billingType: metodo === 'pix' ? 'PIX' : 'CREDIT_CARD', value: centavos / 100, dueDate: vencimento, description: descricao, externalReference: pedido });
    },
    pix: id => call(`/payments/${encodeURIComponent(id)}/pixQrCode`),
    payment: id => call(`/payments/${encodeURIComponent(id)}`),
    account: () => call('/myAccount/commercialInfo'),
    webhooks: () => call('/webhooks'),
    createWebhook: body => call('/webhooks', body),
    updateWebhook: (id, body) => call(`/webhooks/${encodeURIComponent(id)}`, body, 'PUT'),
  };
}
