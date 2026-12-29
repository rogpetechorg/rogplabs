// Papéis e permissões da administração. Uma rota pede uma permissão; um papel é uma lista de permissões.
export const PERMISSIONS = {
  'produtos:ler': 'Ver produtos, inclusive rascunhos e conteúdo protegido',
  'produtos:escrever': 'Criar, editar, importar, enviar arquivos e apagar rascunhos',
  'produtos:publicar': 'Publicar, despublicar e arquivar produtos',
  'pedidos:ler': 'Ver pedidos e acessos de clientes',
  'acessos:escrever': 'Conceder, revogar e reenviar o link de acesso',
  'fila:ler': 'Ver a fila do lançamento, consentimentos, pedidos de teste e entregas às integrações',
  'fila:escrever': 'Registrar mensagens do WhatsApp (SAIR, confirmação), confirmar inscrição, apagar pedidos de teste e repetir entregas',
  'versoes:ler': 'Ver o resultado das versões da página inicial',
  'versoes:escrever': 'Escolher qual versão da página inicial fica no ar',
  'chaves:gerir': 'Criar e revogar chaves de API',
  'auditoria:ler': 'Ver o registro de ações administrativas',
};

export const ROLES = {
  admin: Object.keys(PERMISSIONS),
  editor: ['produtos:ler', 'produtos:escrever', 'produtos:publicar', 'versoes:ler', 'versoes:escrever'],
  suporte: ['produtos:ler', 'pedidos:ler', 'acessos:escrever', 'fila:ler', 'fila:escrever', 'versoes:ler'],
  leitura: ['produtos:ler', 'pedidos:ler', 'fila:ler', 'versoes:ler'],
};

export const isRole = role => Object.hasOwn(ROLES, role);

export function actorFor({ id, nome, papel, via }) {
  const allowed = new Set(ROLES[papel] || []);
  return { id, nome, papel, via, permissoes: [...allowed], can: permission => allowed.has(permission) };
}
