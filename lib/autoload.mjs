// Carregamento por convenção: o caminho do arquivo é o nome. app/controllers/admin/products.mjs → 'admin/products'.
// Criar o arquivo na pasta certa basta; não há lista de imports para manter.
import { readdir } from 'node:fs/promises';

export async function loadModules(directory) {
  const entries = await readdir(directory, { recursive: true });
  const names = entries.filter(name => name.endsWith('.mjs')).map(name => name.replaceAll('\\', '/')).sort();
  const loaded = await Promise.all(names.map(async name => [name.slice(0, -4), await import(new URL(name, directory).href)]));
  for (const [name, module] of loaded) if (typeof module.default !== 'function') throw new Error(`${name}: exporte uma função padrão que receba o contexto`);
  return Object.fromEntries(loaded);
}

// Instancia cada módulo com o contexto da aplicação (config, store, serviços).
export async function instantiate(directory, context) {
  return Object.fromEntries(Object.entries(await loadModules(directory)).map(([name, module]) => [name, module.default(context)]));
}
