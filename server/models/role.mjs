// Papéis e permissões da administração. Uma rota pede uma permissão; um papel é uma lista de permissões.
export const PERMISSIONS = {
  'produtos:ler': 'Ver produtos, inclusive rascunhos e conteúdo protegido',
  'produtos:escrever': 'Criar, editar, importar, enviar arquivos e apagar rascunhos',
  'produtos:publicar': 'Publicar, despublicar e arquivar produtos',
  'pedidos:ler': 'Ver pedidos e acessos de clientes',
  'acessos:escrever': 'Conceder, revogar e reenviar o link de acesso',
  'chaves:gerir': 'Criar e revogar chaves de API',
  'auditoria:ler': 'Ver o registro de ações administrativas',
};

export const ROLES = {
  admin: Object.keys(PERMISSIONS),
  editor: ['produtos:ler', 'produtos:escrever', 'produtos:publicar'],
  suporte: ['produtos:ler', 'pedidos:ler', 'acessos:escrever'],
  leitura: ['produtos:ler', 'pedidos:ler'],
};

export const isRole = role => Object.hasOwn(ROLES, role);

export function actorFor({ id, nome, papel, via }) {
  const allowed = new Set(ROLES[papel] || []);
  return { id, nome, papel, via, permissoes: [...allowed], can: permission => allowed.has(permission) };
}
