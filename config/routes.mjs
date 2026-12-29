// Todas as rotas da API, em um só lugar. [método, caminho, 'recurso#ação', filtros]
// 'admin/orders#index' chama index() de app/controllers/admin/orders.mjs. Ação inexistente impede o servidor de subir.
// Filtros: origin (mesmo site), json (corpo JSON), limit [escopo, por minuto], can (permissão de admin).
// Páginas HTML vêm de app/views/pages (Astro), estáticas ou renderizadas no servidor. A exceção é /, que tem duas versões.
const form = { origin: true, json: true };

export const routes = [
  ['GET', '/healthz', 'health#show'],
  ['GET', '/', 'home#show'],

  // Formulários públicos
  ['POST', '/api/leads', 'leads#create', { ...form, limit: ['forms', 10] }],
  ['POST', '/api/events', 'events#create', { ...form, limit: ['events', 120] }],
  ['POST', '/api/newsletter/subscribe', 'newsletter#create', { ...form, limit: ['forms', 10] }],
  ['POST', '/api/fila', 'waitlist#create', { ...form, limit: ['forms', 10] }],
  ['POST', '/api/sugestoes', 'suggestions#create', { ...form, limit: ['forms', 10] }],
  ['GET', '/api/fila/eu', 'waitlist#show', { limit: ['fila', 60] }],

  // Loja
  ['GET', '/api/produtos', 'products#index', { limit: ['catalogo', 120] }],
  ['GET', '/api/produtos/:id', 'products#show', { limit: ['catalogo', 120] }],
  ['POST', '/api/pedidos', 'orders#create', { ...form, limit: ['compra', 12] }],
  ['GET', '/api/pedidos/:id', 'orders#show', { limit: ['pedido', 60] }],
  ['POST', '/webhooks/asaas', 'webhooks#asaas'],
  ['POST', '/webhooks/payments', 'webhooks#payments', { json: true }],
  ['POST', '/webhooks/chatwoot', 'webhooks#chatwoot'],

  // Área do cliente
  ['GET', '/api/acesso/eu', 'access#me'],
  ['GET', '/api/acesso/arquivos/:produto/:nome', 'access#file', { limit: ['download', 60] }],
  ['POST', '/api/acesso/link', 'access#requestLink', { ...form, limit: ['link', 6] }],
  ['POST', '/api/acesso/entrar', 'access#enter', { ...form, limit: ['link', 12] }],
  ['POST', '/api/acesso/sair', 'access#leave', form],

  // Administração (chave de API ou sessão de admin)
  ['POST', '/api/admin/sessao/link', 'admin/session#requestLink', { ...form, limit: ['admin-link', 6] }],
  ['POST', '/api/admin/sessao/entrar', 'admin/session#enter', { ...form, limit: ['admin-link', 12] }],
  ['POST', '/api/admin/sessao/sair', 'admin/session#leave', form],
  ['GET', '/api/admin/eu', 'admin/session#me', { can: 'produtos:ler' }],

  ['GET', '/api/admin/produtos', 'admin/products#index', { can: 'produtos:ler' }],
  ['POST', '/api/admin/produtos/importar', 'admin/products#import', { json: true, can: 'produtos:escrever' }],
  ['GET', '/api/admin/produtos/:id', 'admin/products#show', { can: 'produtos:ler' }],
  ['PUT', '/api/admin/produtos/:id', 'admin/products#upsert', { json: true, can: 'produtos:escrever' }],
  ['DELETE', '/api/admin/produtos/:id', 'admin/products#destroy', { can: 'produtos:escrever' }],
  ['POST', '/api/admin/produtos/:id/:acao', 'admin/products#transition', { can: 'produtos:publicar' }],
  ['PUT', '/api/admin/produtos/:id/arquivos/:nome', 'admin/products#uploadFile', { can: 'produtos:escrever' }],
  ['DELETE', '/api/admin/produtos/:id/arquivos/:nome', 'admin/products#deleteFile', { can: 'produtos:escrever' }],

  ['GET', '/api/admin/pedidos', 'admin/orders#index', { can: 'pedidos:ler' }],
  ['GET', '/api/admin/acessos', 'admin/grants#show', { can: 'pedidos:ler' }],
  ['POST', '/api/admin/acessos/conceder', 'admin/grants#create', { json: true, can: 'acessos:escrever' }],
  ['POST', '/api/admin/acessos/revogar', 'admin/grants#destroy', { json: true, can: 'acessos:escrever' }],
  ['POST', '/api/admin/acessos/link', 'admin/grants#sendLink', { json: true, can: 'acessos:escrever' }],

  ['GET', '/api/admin/fila', 'admin/waitlist#index', { can: 'fila:ler' }],
  ['GET', '/api/admin/fila/:id/consentimentos', 'admin/waitlist#consents', { can: 'fila:ler' }],
  ['POST', '/api/admin/fila/:id/confirmar', 'admin/waitlist#confirm', { can: 'fila:escrever' }],
  ['POST', '/api/admin/fila/whatsapp', 'admin/waitlist#whatsapp', { json: true, can: 'fila:escrever' }],
  ['GET', '/api/admin/sugestoes', 'admin/suggestions#index', { can: 'fila:ler' }],
  ['DELETE', '/api/admin/sugestoes/:id', 'admin/suggestions#destroy', { can: 'fila:escrever' }],
  ['GET', '/api/admin/outbox', 'admin/outbox#index', { can: 'fila:ler' }],
  ['POST', '/api/admin/outbox/:id/repetir', 'admin/outbox#retry', { can: 'fila:escrever' }],

  ['GET', '/api/admin/versoes', 'admin/versions#show', { can: 'versoes:ler' }],
  ['PUT', '/api/admin/versoes', 'admin/versions#update', { json: true, can: 'versoes:escrever' }],

  ['GET', '/api/admin/chaves', 'admin/keys#index', { can: 'chaves:gerir' }],
  ['POST', '/api/admin/chaves', 'admin/keys#create', { json: true, can: 'chaves:gerir' }],
  ['DELETE', '/api/admin/chaves/:id', 'admin/keys#destroy', { can: 'chaves:gerir' }],
  ['GET', '/api/admin/auditoria', 'admin/audit#index', { can: 'auditoria:ler' }],
];
