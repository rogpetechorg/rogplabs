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
    async charge({ customer, metodo, centavos, descricao, pedido }) {
      const due = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      return call('/payments', { customer, billingType: metodo === 'pix' ? 'PIX' : 'CREDIT_CARD', value: centavos / 100, dueDate: due, description: descricao, externalReference: pedido });
    },
    pix: id => call(`/payments/${encodeURIComponent(id)}/pixQrCode`),
    payment: id => call(`/payments/${encodeURIComponent(id)}`),
    account: () => call('/myAccount/commercialInfo'),
    webhooks: () => call('/webhooks'),
    createWebhook: body => call('/webhooks', body),
    updateWebhook: (id, body) => call(`/webhooks/${encodeURIComponent(id)}`, body, 'PUT'),
  };
}

export function validCpfCnpj(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (/^(\d)\1+$/.test(digits)) return '';
  const check = (base, weights) => { const sum = weights.reduce((total, w, i) => total + Number(base[i]) * w, 0) % 11; return sum < 2 ? 0 : 11 - sum; };
  if (digits.length === 11) {
    const d1 = (() => { const s = [...digits.slice(0, 9)].reduce((t, n, i) => t + Number(n) * (10 - i), 0) * 10 % 11; return s === 10 ? 0 : s; })();
    const d2 = (() => { const s = [...digits.slice(0, 10)].reduce((t, n, i) => t + Number(n) * (11 - i), 0) * 10 % 11; return s === 10 ? 0 : s; })();
    return d1 === Number(digits[9]) && d2 === Number(digits[10]) ? digits : '';
  }
  if (digits.length === 14) {
    const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], w2 = [6, ...w1];
    return check(digits, w1) === Number(digits[12]) && check(digits, w2) === Number(digits[13]) ? digits : '';
  }
  return '';
}
