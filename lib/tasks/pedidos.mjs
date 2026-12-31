// Pedidos da loja.

export const ajuda = [
  'listar [--estado pago] [--produto id] [--email x]',
];

export default ({ flags, api }) => ({
  listar: async () => {
    const query = new URLSearchParams(Object.entries({ estado: flags.estado, produto: flags.produto, email: flags.email }).filter(([, v]) => v)).toString();
    const { pedidos } = await api('GET', `/pedidos${query ? `?${query}` : ''}`);
    console.table(pedidos.map(o => ({ pedido: o.id.slice(0, 8), produto: o.produto, estado: o.estado, metodo: o.metodo, valor: (o.valor / 100).toFixed(2), email: o.email, criado: o.createdAt.slice(0, 16), 'desistência até': o.desistenciaAte ?? '', 'devolução pedida': o.devolucaoPedida?.em.slice(0, 10) ?? '' })));
  },
});
