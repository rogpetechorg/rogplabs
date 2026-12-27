#!/usr/bin/env node
// CLI de operação do rogpLabs: `pnpm labs <grupo> <ação> [...]`. Feita para pessoas e agentes.
// Cada grupo é um arquivo de lib/tasks/ (como as tarefas do Rails): `produtos importar` → lib/tasks/produtos.mjs.
// Referência: docs/operacao.md.
import * as cli from '../lib/cli/console.mjs';
import { api } from '../lib/cli/admin-api.mjs';
import * as dokploy from '../lib/cli/dokploy.mjs';
import { loadModules } from '../lib/autoload.mjs';

const tasks = await loadModules(new URL('../lib/tasks/', import.meta.url));
const { group, action, args } = cli;
// Um grupo pode exportar `padrao`: a ação de quem digita só o nome do grupo.
const name = action ?? tasks[group]?.padrao;
const actions = tasks[group]?.default({ ...cli, ...dokploy, api });
const run = actions && Object.hasOwn(actions, name) ? actions[name] : null;
if (!run) {
  const lines = Object.entries(tasks).flatMap(([name, { ajuda }]) => ajuda.map(line => `  ${name} ${line}`));
  console.log(`Uso: pnpm labs <grupo> <ação> [argumentos] [--opções]\n\nAmbiente: LABS_URL (padrão ${dokploy.APPS.producao.origin}), LABS_TOKEN (ADMIN_TOKEN ou chave de API)\n\n${lines.join('\n')}`);
  process.exit(group && !['ajuda', 'help', '--help'].includes(group) ? 1 : 0);
}
await run(args);
