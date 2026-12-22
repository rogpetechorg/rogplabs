#!/usr/bin/env node
// CLI de operação do rogpLabs: `pnpm labs <grupo> <ação> [...]`. Feita para pessoas e agentes.
// Fala com a API de administração (LABS_URL + LABS_TOKEN) e, para configuração, com Dokploy, Asaas e Listmonk.
// `pnpm labs ajuda` lista tudo. Referência: docs/operacao.md.
import { readFile, writeFile } from 'node:fs/promises';
import { basename, resolve, dirname } from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APPS = { producao: { id: 'Lc02EiOoY_ubDxNN453OO', origin: 'https://rogplabs.rogpe.tech' }, homologacao: { id: 'pkEMlsCOWrAxCotpNx6h8', origin: process.env.LABS_STAGE_URL || '' } };
const env = process.env;
const [group, action, ...rest] = process.argv.slice(2);
const flags = {}, args = [];
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) { const key = rest[i].slice(2); flags[key] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true; } else args.push(rest[i]);
}
const fail = message => { console.error(`erro: ${message}`); process.exit(1); };
const print = value => console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2));
const need = (value, message) => value || fail(message);

// ---- API de administração -------------------------------------------------------------------
const labsUrl = (env.LABS_URL || APPS.producao.origin).replace(/\/$/, '');
async function api(method, path, body, headers = {}) {
  const token = need(env.LABS_TOKEN, 'defina LABS_TOKEN (ADMIN_TOKEN ou uma chave criada com `labs chaves criar`)');
  const binary = body instanceof Uint8Array;
  const response = await fetch(`${labsUrl}/api/admin${path}`, {
    method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': binary ? 'application/octet-stream' : 'application/json' }), ...headers },
    body: body === undefined ? undefined : binary ? body : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { print(data); fail(`HTTP ${response.status} em ${method} ${path}`); }
  return data;
}
const readJsonFile = async file => { try { return JSON.parse(await readFile(need(file, 'informe o arquivo JSON'), 'utf8')); } catch (error) { fail(`não consegui ler ${file}: ${error.message}`); } };

// ---- Dokploy (variáveis de ambiente do app) -------------------------------------------------
const dokployUrl = (env.DOKPLOY_URL || 'https://dokploy.rogpe.tech').replace(/\/$/, '');
async function dokploy(path, body) {
  const token = need(env.DOKPLOY_TOKEN, 'defina DOKPLOY_TOKEN para alterar o ambiente no Dokploy');
  const response = await fetch(`${dokployUrl}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-api-key': token, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (!response.ok) fail(`Dokploy recusou ${path}: HTTP ${response.status}`);
  return response.json().catch(() => ({}));
}
function appFor(name = 'homologacao') { return APPS[name] || fail('use --app producao ou --app homologacao'); }
// Mescla variáveis no ambiente do app sem apagar as demais. Valores nunca são impressos.
async function setEnv(appName, values, { onlyMissing = [] } = {}) {
  const app = appFor(appName);
  const current = await dokploy(`application.one?applicationId=${app.id}`);
  const lines = String(current.env || '').split('\n');
  const keys = new Map(lines.map((line, i) => [line.split('=')[0], i]).filter(([k]) => k));
  const changed = [];
  for (const [key, value] of Object.entries(values)) {
    if (onlyMissing.includes(key) && keys.has(key)) continue;
    const line = `${key}=${value}`;
    if (keys.has(key)) lines[keys.get(key)] = line; else lines.push(line);
    changed.push(key);
  }
  if (!changed.length) return [];
  await dokploy('application.saveEnvironment', { applicationId: app.id, env: lines.filter((l, i) => l || i < lines.length - 1).join('\n'), buildArgs: current.buildArgs ?? null, buildSecrets: current.buildSecrets ?? null, createEnvFile: current.createEnvFile ?? true });
  return changed;
}
async function deployIf(appName) {
  if (!flags.deploy) return console.log(`Para aplicar: pnpm labs app publicar --app ${appName}`);
  await dokploy('application.deploy', { applicationId: appFor(appName).id }); console.log('Deploy solicitado.');
}
const secret = () => randomBytes(32).toString('base64url');

// ---- Comandos -------------------------------------------------------------------------------
const commands = {
  produtos: {
    listar: async () => { const { produtos } = await api('GET', '/produtos'); console.table(produtos.map(p => ({ id: p.id, tipo: p.tipo, estado: p.estado, preco: (p.preco / 100).toFixed(2), versao: p.versao, titulo: p.titulo }))); },
    ver: async ([id]) => print(await api('GET', `/produtos/${need(id, 'informe o id')}`)),
    importar: async ([file]) => print(await api('POST', '/produtos/importar', { ...(await readJsonFile(file)), ...(flags.simular ? { simular: true } : {}) })),
    salvar: async ([file]) => {
      const product = await readJsonFile(file);
      print(await api('PUT', `/produtos/${need(product.id, 'o JSON precisa de "id"')}`, product, flags.versao ? { 'if-match': String(flags.versao) } : {}));
    },
    exportar: async ([file]) => {
      const { produtos } = await api('GET', '/produtos');
      const clean = produtos.map(({ versao, criadoEm, atualizadoEm, publicadoEm, estado, ...p }) => p);
      const text = `${JSON.stringify({ produtos: clean }, null, 2)}\n`;
      if (file) { await writeFile(file, text); console.log(`${clean.length} produtos em ${file}`); } else process.stdout.write(text);
    },
    publicar: async ([id]) => print(await api('POST', `/produtos/${need(id, 'informe o id')}/publicar`)),
    despublicar: async ([id]) => print(await api('POST', `/produtos/${need(id, 'informe o id')}/despublicar`)),
    arquivar: async ([id]) => print(await api('POST', `/produtos/${need(id, 'informe o id')}/arquivar`)),
    apagar: async ([id]) => print(await api('DELETE', `/produtos/${need(id, 'informe o id')}`)),
  },
  arquivos: {
    enviar: async ([id, path]) => {
      const name = flags.nome || basename(need(path, 'uso: labs arquivos enviar <produto> <caminho> [--nome arquivo.zip]'));
      print(await api('PUT', `/produtos/${need(id, 'informe o produto')}/arquivos/${encodeURIComponent(name)}`, new Uint8Array(await readFile(path))));
    },
    apagar: async ([id, name]) => print(await api('DELETE', `/produtos/${id}/arquivos/${encodeURIComponent(need(name, 'informe o nome'))}`)),
  },
  pedidos: {
    listar: async () => {
      const query = new URLSearchParams(Object.entries({ estado: flags.estado, produto: flags.produto, email: flags.email }).filter(([, v]) => v)).toString();
      const { pedidos } = await api('GET', `/pedidos${query ? `?${query}` : ''}`);
      console.table(pedidos.map(o => ({ pedido: o.id.slice(0, 8), produto: o.produto, estado: o.estado, metodo: o.metodo, valor: (o.valor / 100).toFixed(2), email: o.email, criado: o.createdAt.slice(0, 16) })));
    },
  },
  acessos: {
    ver: async ([email]) => print(await api('GET', `/acessos?email=${encodeURIComponent(need(email, 'informe o e-mail'))}`)),
    conceder: async ([email, produto]) => print(await api('POST', '/acessos/conceder', { email, produto, enviarLink: Boolean(flags['enviar-link']) })),
    revogar: async ([email, produto]) => print(await api('POST', '/acessos/revogar', { email, produto })),
    link: async ([email]) => print(await api('POST', '/acessos/link', { email })),
  },
  chaves: {
    listar: async () => { const { chaves } = await api('GET', '/chaves'); console.table(chaves.map(k => ({ id: k.id, nome: k.nome, papel: k.papel, ultimoUso: k.ultimoUso, revogada: k.revogadaEm }))); },
    criar: async ([nome]) => {
      const created = await api('POST', '/chaves', { nome: need(nome, 'uso: labs chaves criar "<nome>" --papel editor'), papel: flags.papel || 'editor' });
      console.log(`Chave criada (${created.papel}). Ela só aparece agora; guarde no cofre de segredos:\n${created.chave}`);
    },
    revogar: async ([id]) => print(await api('DELETE', `/chaves/${need(id, 'informe o id')}`)),
  },
  fila: {
    listar: async () => {
      const { total, confirmadas, inscricoes } = await api('GET', '/fila');
      console.log(`${total} inscrições, ${confirmadas} confirmadas`);
      console.table(inscricoes.map(e => ({ posicao: e.posicao, codigo: e.codigo, nome: e.nome, email: e.email, whatsapp: e.consentimentos.whatsapp ? e.telefone : '', confirmado: e.canalConfirmacao || '', indicacoes: e.indicacoesConfirmadas, interesses: e.interesses.join(' ') })));
    },
    consentimentos: async ([id]) => print(await api('GET', `/fila/${need(id, 'informe o id da inscrição')}/consentimentos`)),
    confirmar: async ([id]) => print(await api('POST', `/fila/${need(id, 'informe o id da inscrição')}/confirmar`)),
    // Repassa uma mensagem recebida no WhatsApp: SAIR/PARAR registra a saída; "Confirmar fila <código>" confirma.
    whatsapp: async ([telefone, ...mensagem]) => print(await api('POST', '/fila/whatsapp', { telefone: need(telefone, 'uso: labs fila whatsapp <telefone> <mensagem>'), mensagem: mensagem.join(' ') })),
  },
  outbox: {
    listar: async () => {
      const { jobs } = await api('GET', `/outbox${flags.estado ? `?estado=${flags.estado}` : ''}`);
      console.table(jobs.map(j => ({ id: j.id, topico: j.topic, estado: j.state, tentativas: j.attempts, consultas: j.checks, erro: j.lastError, proxima: j.nextAt.slice(0, 16) })));
    },
    repetir: async ([id]) => print(await api('POST', `/outbox/${need(id, 'informe o id do job')}/repetir`)),
  },
  auditoria: { ver: async () => { const { registros } = await api('GET', '/auditoria'); console.table(registros.slice(0, Number(flags.limite || 50))); } },

  // Configura o Asaas de ponta a ponta: valida a chave, cadastra o webhook e grava as variáveis no Dokploy.
  // A chave vem de ASAAS_API_KEY no ambiente de quem roda o comando, nunca da linha de comando.
  asaas: {
    conectar: async () => {
      const appName = flags.app || 'homologacao', app = appFor(appName);
      const origin = (flags.origem || app.origin || fail('informe --origem https://... do app de homologação')).replace(/\/$/, '');
      const apiKey = need(env.ASAAS_API_KEY, 'defina ASAAS_API_KEY no ambiente (não passe a chave como argumento)');
      const production = apiKey.includes('_prod_');
      if (production !== (appName === 'producao')) fail(`a chave é de ${production ? 'produção' : 'sandbox'} e o app é ${appName}`);
      const base = production ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3';
      const call = async (path, method = 'GET', body) => {
        const response = await fetch(base + path, { method, headers: { access_token: apiKey, 'content-type': 'application/json', 'user-agent': 'rogplabs-cli' }, body: body && JSON.stringify(body) });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) { print(data.errors || data); fail(`Asaas recusou ${method} ${path}: HTTP ${response.status}`); }
        return data;
      };
      await call('/customers?limit=1');
      console.log(`Chave válida (${production ? 'produção' : 'sandbox'}).`);
      const token = secret();
      const webhook = {
        name: 'rogpLabs · pagamentos', url: `${origin}/webhooks/asaas`, enabled: true, interrupted: false, sendType: 'SEQUENTIALLY', authToken: token,
        ...(env.ASAAS_WEBHOOK_EMAIL ? { email: env.ASAAS_WEBHOOK_EMAIL } : {}),
        events: ['PAYMENT_CREATED', 'PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED', 'PAYMENT_OVERDUE', 'PAYMENT_DELETED', 'PAYMENT_REFUNDED', 'PAYMENT_REFUND_IN_PROGRESS', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE'],
      };
      const existing = (await call('/webhooks')).data?.find(w => w.url === webhook.url);
      if (existing) await call(`/webhooks/${existing.id}`, 'PUT', webhook); else await call('/webhooks', 'POST', webhook);
      console.log(`Webhook ${existing ? 'atualizado' : 'criado'}: ${webhook.url}`);
      const changed = await setEnv(appName, { ASAAS_API_KEY: apiKey, ASAAS_BASE_URL: base, ASAAS_WEBHOOK_TOKEN: token, ACCESS_SECRET: secret(), ADMIN_TOKEN: secret() }, { onlyMissing: ['ACCESS_SECRET', 'ADMIN_TOKEN'] });
      console.log(`Variáveis gravadas no Dokploy (${appName}): ${changed.join(', ')}`);
      await deployIf(appName);
    },
  },

  // Instala (ou atualiza) o modelo transacional do link de acesso no Listmonk e grava ACCESS_MAIL_TEMPLATE_ID.
  email: {
    instalar: async () => {
      const base = need(env.LISTMONK_URL, 'defina LISTMONK_URL (ex.: https://listmonk.rogpe.tech)').replace(/\/$/, '');
      const auth = `Basic ${Buffer.from(need(env.LISTMONK_CREDENTIALS, 'defina LISTMONK_CREDENTIALS (usuário de API:token, com permissão de templates)')).toString('base64')}`;
      const call = async (path, method = 'GET', body) => {
        const response = await fetch(base + path, { method, headers: { authorization: auth, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) { print(data); fail(`Listmonk recusou ${method} ${path}: HTTP ${response.status}`); }
        return data.data;
      };
      const name = 'rogpLabs · link de acesso';
      const template = { name, type: 'tx', subject: 'Seu link de acesso ao rogpLabs', body: await readFile(resolve(ROOT, 'emails/acesso.html'), 'utf8') };
      const found = (await call('/api/templates')).find(t => t.name === name);
      const saved = found ? await call(`/api/templates/${found.id}`, 'PUT', template) : await call('/api/templates', 'POST', template);
      const id = saved?.id ?? found?.id;
      console.log(`Modelo ${found ? 'atualizado' : 'criado'} no Listmonk: id ${id}`);
      if (flags.app) {
        const changed = await setEnv(flags.app, { ACCESS_MAIL_TEMPLATE_ID: String(id), ACCESS_MAIL_BASE_URL: env.ACCESS_MAIL_BASE_URL || base });
        console.log(`Variáveis gravadas no Dokploy (${flags.app}): ${changed.join(', ')}`);
        await deployIf(flags.app);
      }
    },
  },

  app: {
    // Gera ACCESS_SECRET e ADMIN_TOKEN que faltarem e define ADMIN_EMAILS.
    configurar: async () => {
      const appName = flags.app || 'homologacao';
      const values = { ACCESS_SECRET: secret(), ADMIN_TOKEN: secret(), ...(flags.admins ? { ADMIN_EMAILS: flags.admins } : {}) };
      const changed = await setEnv(appName, values, { onlyMissing: ['ACCESS_SECRET', 'ADMIN_TOKEN'] });
      console.log(changed.length ? `Variáveis gravadas no Dokploy (${appName}): ${changed.join(', ')}` : 'Nada a mudar.');
      await deployIf(appName);
    },
    publicar: async () => { flags.deploy = true; await deployIf(flags.app || 'homologacao'); },
  },
};

const help = `Uso: pnpm labs <grupo> <ação> [argumentos] [--opções]

Ambiente: LABS_URL (padrão ${APPS.producao.origin}), LABS_TOKEN (ADMIN_TOKEN ou chave de API)

  produtos listar | ver <id> | exportar [arquivo]
  produtos importar <arquivo.json> [--simular]     cria ou atualiza vários (sempre como rascunho)
  produtos salvar <produto.json> [--versao N]      cria ou atualiza um
  produtos publicar | despublicar | arquivar | apagar <id>
  arquivos enviar <produto> <caminho> [--nome x]   arquivos apagar <produto> <nome>
  pedidos listar [--estado pago] [--produto id] [--email x]
  acessos ver <email> | conceder <email> <produto> [--enviar-link] | revogar <email> <produto> | link <email>
  chaves listar | criar "<nome>" --papel admin|editor|suporte|leitura | revogar <id>
  fila listar | consentimentos <id> | confirmar <id>
  fila whatsapp <telefone> <mensagem>              repassa mensagem recebida: SAIR/PARAR, "Confirmar fila <código>"
  outbox listar [--estado pendente|falhou|expirado|ignorado] | repetir <id>
  auditoria ver [--limite 50]

Configuração (DOKPLOY_TOKEN; --app producao|homologacao; --deploy aplica na hora):
  app configurar [--admins "voce@x.com:admin"]    gera ACCESS_SECRET e ADMIN_TOKEN se faltarem
  asaas conectar [--origem https://...]           usa ASAAS_API_KEY do ambiente; cria o webhook e grava as variáveis
  email instalar                                   usa LISTMONK_URL e LISTMONK_CREDENTIALS; instala emails/acesso.html
  app publicar                                     dispara o deploy`;

const run = commands[group]?.[action] ?? (group === 'auditoria' ? commands.auditoria.ver : null);
if (!run) { console.log(help); process.exit(group && !['ajuda', 'help', '--help'].includes(group) ? 1 : 0); }
await run(args);
