// Roteador declarativo. Cada rota de config/routes.mjs declara método, caminho, 'recurso#ação' e filtros:
//   origin    recusa POST/PUT/DELETE vindos de outro site (cookie de navegador).
//   json      exige corpo application/json.
//   limit     [escopo, máximo por minuto e endereço].
//   can       permissão exigida (app/models/role.mjs). Aceita chave de API (Bearer) ou sessão de admin.
import { json, HttpError, clientAddress } from './respond.mjs';

function compile(path) {
  const keys = [];
  const pattern = path.replace(/:([a-zA-Z]+)/g, (_, key) => { keys.push(key); return '([^/]+)'; });
  return { regex: new RegExp(`^${pattern}/?$`), keys };
}

// 'admin/orders#index' → controllers['admin/orders'].index. Erro de nome aparece ao subir, não na requisição.
function resolveAction(controllers, target) {
  const [resource, name] = target.split('#');
  const controller = controllers[resource];
  if (typeof controller?.[name] !== 'function') throw new Error(`rota sem ação: ${target} (app/controllers/${resource}.mjs)`);
  return context => controller[name](context);
}

export function createRouter(routes, controllers, { config, authenticate }) {
  const table = routes.map(([method, path, target, options = {}]) => ({ method, options, action: resolveAction(controllers, target), ...compile(path) }));
  const buckets = new Map();

  function limited(req, [scope, max]) {
    const key = `${scope}:${clientAddress(req, config.trustProxy)}`, now = Date.now();
    for (const [k, value] of buckets) if (value.until < now) buckets.delete(k);
    if (!buckets.has(key) && buckets.size > 10000) return true;
    const bucket = buckets.get(key) || { count: 0, until: now + 60000 }; bucket.count++; buckets.set(key, bucket);
    return bucket.count > max;
  }

  return async function dispatch(req, res, url) {
    const candidates = table.filter(route => route.regex.test(url.pathname));
    if (!candidates.length) return false;
    const route = candidates.find(r => r.method === req.method || (r.method === 'GET' && req.method === 'HEAD'));
    if (!route) { json(res, 405, { error: 'method_not_allowed' }); return true; }
    const { options } = route;
    const writes = !['GET', 'HEAD'].includes(req.method);
    const params = Object.fromEntries(route.keys.map((key, i) => [key, decodeURIComponent(url.pathname.match(route.regex)[i + 1])]));
    try {
      if (options.origin && writes && req.headers.origin && req.headers.origin !== config.publicOrigin) throw new HttpError(403, 'origin');
      if (options.json && writes && !String(req.headers['content-type']).includes('application/json')) throw new HttpError(415, 'content_type');
      if (options.limit && limited(req, options.limit)) throw new HttpError(429, 'rate_limited');
      let actor = null;
      if (options.can) {
        actor = await authenticate(req);
        if (!actor) throw new HttpError(401, 'nao_autenticado');
        // Sessão por cookie exige o mesmo site em toda escrita (CSRF). Chave de API não depende de cookie.
        if (actor.via === 'cookie' && writes && req.headers.origin !== config.publicOrigin) throw new HttpError(403, 'origin');
        if (!actor.can(options.can)) throw new HttpError(403, 'sem_permissao');
      }
      await route.action({ req, res, url, params, actor, json: (status, data, headers) => json(res, status, data, headers) });
    } catch (error) {
      if (res.headersSent) { res.destroy(); return true; }
      if (error instanceof HttpError) json(res, error.status, { error: error.code, ...error.extra });
      else { console.error(error); json(res, 500, { error: 'erro_interno' }); }
    }
    return true;
  };
}
