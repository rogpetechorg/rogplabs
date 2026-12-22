// Efeitos externos (Listmonk, Twenty, gateway).

export const ajuda = [
  'listar [--estado pendente|falhou|expirado|ignorado] | repetir <id>',
];

export default ({ flags, api, need, print }) => ({
  listar: async () => {
    const { jobs } = await api('GET', `/outbox${flags.estado ? `?estado=${flags.estado}` : ''}`);
    console.table(jobs.map(j => ({ id: j.id, topico: j.topic, estado: j.state, tentativas: j.attempts, consultas: j.checks, erro: j.lastError, proxima: j.nextAt.slice(0, 16) })));
  },
  repetir: async ([id]) => print(await api('POST', `/outbox/${need(id, 'informe o id do job')}/repetir`)),
});
