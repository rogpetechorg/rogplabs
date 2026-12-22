// Fila do lançamento.

export const ajuda = [
  'listar | consentimentos <id> | confirmar <id>',
  'whatsapp <telefone> <mensagem>          repassa mensagem recebida: SAIR/PARAR, "Confirmar fila <código>"',
];

export default ({ api, need, print }) => ({
  listar: async () => {
    const { total, confirmadas, inscricoes } = await api('GET', '/fila');
    console.log(`${total} inscrições, ${confirmadas} confirmadas`);
    console.table(inscricoes.map(e => ({ posicao: e.posicao, codigo: e.codigo, nome: e.nome, email: e.email, whatsapp: e.consentimentos.whatsapp ? e.telefone : '', confirmado: e.canalConfirmacao || '', indicacoes: e.indicacoesConfirmadas, interesses: e.interesses.join(' ') })));
  },
  consentimentos: async ([id]) => print(await api('GET', `/fila/${need(id, 'informe o id da inscrição')}/consentimentos`)),
  confirmar: async ([id]) => print(await api('POST', `/fila/${need(id, 'informe o id da inscrição')}/confirmar`)),
  // Repassa uma mensagem recebida no WhatsApp: SAIR/PARAR registra a saída; "Confirmar fila <código>" confirma.
  whatsapp: async ([telefone, ...mensagem]) => print(await api('POST', '/fila/whatsapp', { telefone: need(telefone, 'uso: labs fila whatsapp <telefone> <mensagem>'), mensagem: mensagem.join(' ') })),
});
