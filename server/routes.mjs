// Todas as rotas da API, em um só lugar. [método, caminho, ação, filtros]
// Filtros: origin (mesmo site), json (corpo JSON), limit [escopo, por minuto], can (permissão de admin).
// Páginas HTML não estão aqui: vêm de src/pages (Astro), estáticas ou renderizadas no servidor.
const form = { origin: true, json: true };

export function routes(c) {
  return [
    ['GET', '/healthz', c.health],

    // Formulários públicos
    ['POST', '/api/leads', c.forms.lead, { ...form, limit: ['forms', 10] }],
    ['POST', '/api/events', c.forms.event, { ...form, limit: ['events', 120] }],
    ['POST', '/api/newsletter/subscribe', c.forms.subscribe, { ...form, limit: ['forms', 10] }],
    ['POST', '/api/fila', c.forms.join, { ...form, limit: ['forms', 10] }],
    ['GET', '/api/fila/eu', c.forms.queueStatus, { limit: ['fila', 60] }],

    // Loja
    ['GET', '/api/produtos', c.catalog.index, { limit: ['catalogo', 120] }],
    ['GET', '/api/produtos/:id', c.catalog.show, { limit: ['catalogo', 120] }],
    ['POST', '/api/pedidos', c.orders.create, { ...form, limit: ['compra', 12] }],
    ['GET', '/api/pedidos/:id', c.orders.show, { limit: ['pedido', 60] }],
    ['POST', '/webhooks/asaas', c.webhooks.asaas],

    // Área do cliente
    ['GET', '/api/acesso/eu', c.access.me],
    ['GET', '/api/acesso/arquivos/:produto/:nome', c.access.file, { limit: ['download', 60] }],
    ['POST', '/api/acesso/link', c.access.requestLink, { ...form, limit: ['link', 6] }],
    ['POST', '/api/acesso/entrar', c.access.enter, { ...form, limit: ['link', 12] }],
    ['POST', '/api/acesso/sair', c.access.leave, form],

    // Administração (chave de API ou sessão de admin)
    ['POST', '/api/admin/sessao/link', c.admin.session.requestLink, { ...form, limit: ['admin-link', 6] }],
    ['POST', '/api/admin/sessao/entrar', c.admin.session.enter, { ...form, limit: ['admin-link', 12] }],
    ['POST', '/api/admin/sessao/sair', c.admin.session.leave, form],
    ['GET', '/api/admin/eu', c.admin.session.me, { can: 'produtos:ler' }],

    ['GET', '/api/admin/produtos', c.admin.products.index, { can: 'produtos:ler' }],
    ['POST', '/api/admin/produtos/importar', c.admin.products.import, { json: true, can: 'produtos:escrever' }],
    ['GET', '/api/admin/produtos/:id', c.admin.products.show, { can: 'produtos:ler' }],
    ['PUT', '/api/admin/produtos/:id', c.admin.products.upsert, { json: true, can: 'produtos:escrever' }],
    ['DELETE', '/api/admin/produtos/:id', c.admin.products.destroy, { can: 'produtos:escrever' }],
    ['POST', '/api/admin/produtos/:id/:acao', c.admin.products.transition, { can: 'produtos:publicar' }],
    ['PUT', '/api/admin/produtos/:id/arquivos/:nome', c.admin.products.uploadFile, { can: 'produtos:escrever' }],
    ['DELETE', '/api/admin/produtos/:id/arquivos/:nome', c.admin.products.deleteFile, { can: 'produtos:escrever' }],

    ['GET', '/api/admin/pedidos', c.admin.customers.orders, { can: 'pedidos:ler' }],
    ['GET', '/api/admin/acessos', c.admin.customers.show, { can: 'pedidos:ler' }],
    ['POST', '/api/admin/acessos/conceder', c.admin.customers.grant, { json: true, can: 'acessos:escrever' }],
    ['POST', '/api/admin/acessos/revogar', c.admin.customers.revoke, { json: true, can: 'acessos:escrever' }],
    ['POST', '/api/admin/acessos/link', c.admin.customers.resendLink, { json: true, can: 'acessos:escrever' }],

    ['GET', '/api/admin/fila', c.admin.waitlist.index, { can: 'fila:ler' }],
    ['GET', '/api/admin/fila/:id/consentimentos', c.admin.waitlist.consents, { can: 'fila:ler' }],
    ['POST', '/api/admin/fila/:id/confirmar', c.admin.waitlist.confirm, { can: 'fila:escrever' }],
    ['POST', '/api/admin/fila/whatsapp', c.admin.waitlist.whatsapp, { json: true, can: 'fila:escrever' }],
    ['GET', '/api/admin/outbox', c.admin.waitlist.jobs, { can: 'fila:ler' }],
    ['POST', '/api/admin/outbox/:id/repetir', c.admin.waitlist.retryJob, { can: 'fila:escrever' }],

    ['GET', '/api/admin/chaves', c.admin.keys.index, { can: 'chaves:gerir' }],
    ['POST', '/api/admin/chaves', c.admin.keys.create, { json: true, can: 'chaves:gerir' }],
    ['DELETE', '/api/admin/chaves/:id', c.admin.keys.revoke, { can: 'chaves:gerir' }],
    ['GET', '/api/admin/auditoria', c.admin.keys.audit, { can: 'auditoria:ler' }],
  ];
}
