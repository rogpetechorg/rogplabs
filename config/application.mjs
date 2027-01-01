// Monta a aplicação: ambiente → persistência → modelos → serviços → jobs → controllers → rotas.
// Modelos e serviços têm ordem de dependência e ficam explícitos aqui. Jobs e controllers são carregados pelo nome do arquivo.
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { loadConfig } from './environment.mjs';
import { routes } from './routes.mjs';
import { createRouter } from '../lib/http/router.mjs';
import { createPages } from '../lib/http/pages.mjs';
import { json, HttpError } from '../lib/http/respond.mjs';
import { instantiate } from '../lib/autoload.mjs';
import { Store } from '../lib/store.mjs';
import { createLocks } from '../lib/locks.mjs';
import { createSlots } from '../lib/slots.mjs';
import { createProducts, publicView } from '../app/models/product.mjs';
import { createGrants } from '../app/models/grant.mjs';
import { createApiKeys } from '../app/models/api-key.mjs';
import { createAudit } from '../app/models/audit.mjs';
import { asaasClient } from '../app/services/asaas.mjs';
import { accessMailer } from '../app/mailers/access-mailer.mjs';
import { createAccess } from '../app/services/access.mjs';
import { createAuth } from '../app/services/auth.mjs';
import { createOrders } from '../app/services/orders.mjs';
import { paymentsClient } from '../app/services/payments.mjs';
import { createPaymentsOrders, EMISSIONS } from '../app/services/payments-orders.mjs';
import { createNewsletter } from '../app/services/newsletter.mjs';
import { createOutbox } from '../lib/outbox.mjs';
import { createFunnel } from '../app/services/funnel.mjs';
import { createWaitlist } from '../app/services/waitlist.mjs';
import { createHomeVersions } from '../app/services/home-versions.mjs';

export async function createApp({ root = resolve('dist'), ssrEntry, dataDir, config: env = process.env, request = fetch } = {}) {
  const config = loadConfig(env);
  const store = new Store(dataDir ?? config.dataDir); await store.init();
  const locked = createLocks();

  const products = createProducts({ store, locked, dataDir: store.root, showDrafts: config.showDrafts });
  const grants = createGrants({ store, locked });
  const apiKeys = createApiKeys({ store });
  const audit = createAudit({ store });
  const asaas = asaasClient(config.asaas, request);
  const mailer = accessMailer(config.mail, request);
  const refundMailer = accessMailer({ ...config.mail, templateId: config.mail.refundTemplateId, html: true }, request);
  const alertMailer = accessMailer({ ...config.mail, templateId: config.mail.alertTemplateId }, request);
  const accessService = createAccess({ config, store, mailer });
  const outbox = createOutbox({ store, locked });
  const funnel = createFunnel({ store, outbox, products });
  const orderService = createOrders({ store, grants, access: accessService, asaas, locked, funnel });
  const slots = createSlots(join(store.root, 'emissoes.sqlite'), EMISSIONS);
  const paymentOrders = createPaymentsOrders({ client: paymentsClient(config.payments, request), store, grants, outbox, locked, funnel, slots });
  const authenticate = createAuth({ config, apiKeys, access: accessService });
  // Formas de pagamento que o emissor das compras novas aceita agora.
  const openMethods = async () => config.payments.enabled
    ? (await paymentOrders.methods()).filter(method => config.payments.methods.includes(method)) : asaas ? ['pix', 'cartao'] : [];
  const isTeam = async req => Boolean(req) && (await authenticate(req))?.papel === 'admin';
  // As que esta pessoa pode usar. Lista vazia: a loja mostra o preço e leva à fila. Sem `req`, responde pelo público.
  const paymentMethods = async req => {
    const methods = await openMethods();
    if (config.salesTo === 'publico' || !methods.length) return methods;
    return await isTeam(req) ? methods : [];
  };
  const newsletter = createNewsletter(config, request);
  const waitlist = createWaitlist({ config, store, locked, outbox, funnel });

  // Dados que as páginas renderizadas no servidor (app/views/pages/recursos) leem em Astro.locals.
  const pages = await createPages({ root, ssrEntry, locals: async req => ({ catalogo: (await products.catalog()).map(publicView), testes: await isTeam(req) ? (await products.tests()).map(publicView) : [], rascunhos: config.showDrafts, metodos: await paymentMethods(req), vendaPara: config.salesTo }) });
  const knownPath = path => pages.known.has(path) || /^\/recursos\/[a-z0-9-]+\/(?:comprar\/)?$/.test(path);

  const homeVersions = createHomeVersions({ config, store, locked, available: pages.homes });

  const context = { config, request, store, locked, products, grants, apiKeys, audit, asaas, access: accessService, refundMailer, alertMailer, orders: orderService, paymentOrders, openMethods, paymentMethods, isTeam, newsletter, outbox, funnel, waitlist, knownPath, pages, homeVersions };
  // app/jobs/listmonk.mjs com a função inscrever() atende o tópico 'listmonk.inscrever'.
  for (const [name, handlers] of Object.entries(await instantiate(new URL('../app/jobs/', import.meta.url), context))) {
    for (const [action, handler] of Object.entries(handlers)) outbox.register(`${name}.${action}`, handler);
  }
  const controllers = await instantiate(new URL('../app/controllers/', import.meta.url), context);
  const dispatch = createRouter(routes, controllers, { config, authenticate });

  const server = createServer(async (req, res) => {
    // Homologação e cópias locais ficam fora dos buscadores.
    if (!config.production) res.setHeader('x-robots-tag', 'noindex, nofollow');
    try {
      const url = new URL(req.url, config.publicOrigin);
      if (await dispatch(req, res, url)) return;
      if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'not_found' });
      await pages.handle(req, res, url);
    } catch (error) {
      if (res.headersSent) return res.destroy();
      if (error instanceof HttpError) return json(res, error.status, { error: error.code });
      json(res, 400, { error: 'bad_request' });
    }
  });

  const run = async () => {
    void openMethods(); // mantém a disponibilidade atualizada mesmo sem visitas
    try { await paymentOrders.recover(); } finally { await outbox.run(); }
  };
  await paymentOrders.recover();
  const retry = setInterval(() => run().catch(() => {}), 30000); retry.unref();
  const retention = setInterval(() => store.purge().catch(() => {}), 86400000); retention.unref();
  server.on('close', () => { clearInterval(retry); clearInterval(retention); slots.close(); });
  return { server, storage: store, products, outbox, retry: run };
}
