// Chaves de API para agentes e scripts.

export const ajuda = [
  'listar | criar "<nome>" --papel admin|editor|suporte|leitura | revogar <id>',
];

export default ({ flags, api, need, print }) => ({
  listar: async () => { const { chaves } = await api('GET', '/chaves'); console.table(chaves.map(k => ({ id: k.id, nome: k.nome, papel: k.papel, ultimoUso: k.ultimoUso, revogada: k.revogadaEm }))); },
  criar: async ([nome]) => {
    const created = await api('POST', '/chaves', { nome: need(nome, 'uso: labs chaves criar "<nome>" --papel editor'), papel: flags.papel || 'editor' });
    console.log(`Chave criada (${created.papel}). Ela só aparece agora; guarde no cofre de segredos:\n${created.chave}`);
  },
  revogar: async ([id]) => print(await api('DELETE', `/chaves/${need(id, 'informe o id')}`)),
});
