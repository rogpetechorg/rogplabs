// Registro de auditoria.

export const ajuda = [
  'ver [--limite 50]',
];

export default ({ flags, api }) => ({
  ver: async () => { const { registros } = await api('GET', '/auditoria'); console.table(registros.slice(0, Number(flags.limite || 50))); },
});
