// Catálogo da loja (docs/produtos.md).
import { writeFile } from 'node:fs/promises';

export const ajuda = [
  'listar | ver <id> | exportar [arquivo]',
  'importar <arquivo.json> [--simular]     cria ou atualiza vários (sempre como rascunho)',
  'salvar <produto.json> [--versao N]      cria ou atualiza um',
  'publicar | despublicar | arquivar | apagar <id>',
];

export default ({ flags, api, need, print, readJsonFile }) => ({
  listar: async () => { const { produtos } = await api('GET', '/produtos'); console.table(produtos.map(p => ({ id: p.id, tipo: p.tipo, estado: p.estado, preco: (p.preco / 100).toFixed(2), versao: p.versao, titulo: p.titulo }))); },
  ver: async ([id]) => print(await api('GET', `/produtos/${need(id, 'informe o id')}`)),
  importar: async ([file]) => print(await api('POST', '/produtos/importar', { ...(await readJsonFile(file)), ...(flags.simular ? { simular: true } : {}) })),
  salvar: async ([file]) => {
    const product = await readJsonFile(file);
    print(await api('PUT', `/produtos/${need(product.id, 'o JSON precisa de "id"')}`, product, flags.versao ? { 'if-match': String(flags.versao) } : {}));
  },
  exportar: async ([file]) => {
    const { produtos } = await api('GET', '/produtos');
    const clean = produtos.map(({ versao, criadoEm, atualizadoEm, publicadoEm, ultimoInicio, estado, ...p }) => p);
    const text = `${JSON.stringify({ produtos: clean }, null, 2)}\n`;
    if (file) { await writeFile(file, text); console.log(`${clean.length} produtos em ${file}`); } else process.stdout.write(text);
  },
  publicar: async ([id]) => print(await api('POST', `/produtos/${need(id, 'informe o id')}/publicar`)),
  despublicar: async ([id]) => print(await api('POST', `/produtos/${need(id, 'informe o id')}/despublicar`)),
  arquivar: async ([id]) => print(await api('POST', `/produtos/${need(id, 'informe o id')}/arquivar`)),
  apagar: async ([id]) => print(await api('DELETE', `/produtos/${need(id, 'informe o id')}`)),
});
