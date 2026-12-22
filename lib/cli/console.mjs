// Entrada e saída do CLI: argumentos, opções (--nome valor), erros e impressão.
import { readFile } from 'node:fs/promises';

export const env = process.env;
export const fail = message => { console.error(`erro: ${message}`); process.exit(1); };
export const print = value => console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
export const need = (value, message) => value || fail(message);
export const readJsonFile = async file => { try { return JSON.parse(await readFile(need(file, 'informe o arquivo JSON'), 'utf8')); } catch (error) { fail(`não consegui ler ${file}: ${error.message}`); } };

const [group, action, ...rest] = process.argv.slice(2);
const flags = {}, args = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) { const key = rest[i].slice(2); flags[key] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true; } else args.push(rest[i]);
}
export { group, action, args, flags };
