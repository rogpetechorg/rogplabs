// Arquivos protegidos de um produto (DATA_DIR/arquivos no servidor).
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

export const ajuda = [
  'enviar <produto> <caminho> [--nome x] | apagar <produto> <nome>',
];

export default ({ flags, api, need, print }) => ({
  enviar: async ([id, path]) => {
    const name = flags.nome || basename(need(path, 'uso: labs arquivos enviar <produto> <caminho> [--nome arquivo.zip]'));
    print(await api('PUT', `/produtos/${need(id, 'informe o produto')}/arquivos/${encodeURIComponent(name)}`, new Uint8Array(await readFile(path))));
  },
  apagar: async ([id, name]) => print(await api('DELETE', `/produtos/${id}/arquivos/${encodeURIComponent(need(name, 'informe o nome'))}`)),
});
