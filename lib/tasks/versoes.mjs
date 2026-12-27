// Duas versões da página inicial: resultado e escolha de qual fica no ar.

export const padrao = 'mostrar';
export const ajuda = [
  '                                 visitas, inscrições e vendas de cada versão da página inicial',
  'usar 1|2|ambas                   escolhe a versão no ar; "ambas" divide o público. Vale na hora',
];

const show = ({ situacao, versoes, conclusao }) => {
  console.log(situacao);
  console.table(versoes.map(({ taxa, ...line }) => ({ ...line, taxa: `${(taxa * 100).toFixed(1).replace('.', ',')}%` })));
  console.log(conclusao.texto);
};

export default ({ api, need }) => ({
  mostrar: async () => show(await api('GET', '/versoes')),
  usar: async ([versao]) => show(await api('PUT', '/versoes', { usar: need(versao, 'uso: labs versoes usar 1|2|ambas') })),
});
