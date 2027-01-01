// Apps no Dokploy: variáveis de ambiente e deploy. Valores nunca são impressos.
import { randomBytes } from 'node:crypto';
import { env, fail, flags, need } from './console.mjs';

export const APPS = {
  producao: { id: 'Lc02EiOoY_ubDxNN453OO', origin: 'https://rogplabs.rogpe.tech' },
  homologacao: { id: 'pkEMlsCOWrAxCotpNx6h8', origin: env.LABS_STAGE_URL || 'https://labs.stage.rogpe.tech' },
};

const dokployUrl = (env.DOKPLOY_URL || 'https://dokploy.rogpe.tech').replace(/\/$/, '');
async function dokploy(path, body) {
  const token = need(env.DOKPLOY_TOKEN, 'defina DOKPLOY_TOKEN no ambiente ou carregue a credencial do cofre da VPS Linux para usar o Dokploy');
  const response = await fetch(`${dokployUrl}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-api-key': token, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (!response.ok) fail(`Dokploy recusou ${path}: HTTP ${response.status}`);
  return response.json().catch(() => ({}));
}
export function appFor(name = 'homologacao') { return APPS[name] || fail('use --app producao ou --app homologacao'); }
// Mescla variáveis no ambiente do app sem apagar as demais. Valores nunca são impressos.
export async function setEnv(appName, values, { onlyMissing = [] } = {}) {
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
export async function deployIf(appName) {
  if (!flags.deploy) return console.log(`Para aplicar: pnpm labs app publicar --app ${appName}`);
  await dokploy('application.deploy', { applicationId: appFor(appName).id }); console.log('Deploy solicitado.');
}
export const secret = () => randomBytes(32).toString('base64url');
