// Monta a aplicação: configuração → persistência → modelos → serviços → controllers → rotas.
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { loadConfig } from './config.mjs';
import { routes } from './routes.mjs';
import { createRouter } from './http/router.mjs';
import { createPages } from './http/pages.mjs';
import { json, HttpError } from './http/respond.mjs';
import { Store } from './lib/store.mjs';
import { createLocks } from './lib/locks.mjs';
import { createProducts, publicView } from './models/product.mjs';
import { createGrants } from './models/grant.mjs';
import { createApiKeys } from './models/api-key.mjs';
import { createAudit } from './models/audit.mjs';
import { asaasClient } from './services/asaas.mjs';
import { accessMailer } from './services/mailer.mjs';
import { createAccess } from './services/access.mjs';
import { createAuth } from './services/auth.mjs';
import { createOrders } from './services/orders.mjs';
import { createNewsletter } from './services/newsletter.mjs';
import { createOutbox } from './jobs/outbox.mjs';
import { createFunnel } from './services/funnel.mjs';
import { createWaitlist } from './services/waitlist.mjs';
import { contactJob } from './services/crm.mjs';
import forms from './controllers/forms.mjs';
import catalog from './controllers/catalog.mjs';
import orders from './controllers/orders.mjs';
import webhooks from './controllers/webhooks.mjs';
import access from './controllers/access.mjs';
import adminSession from './controllers/admin/session.mjs';
import adminProducts from './controllers/admin/products.mjs';
import adminCustomers from './controllers/admin/customers.mjs';
import adminKeys from './controllers/admin/keys.mjs';
import adminWaitlist from './controllers/admin/waitlist.mjs';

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
  const accessService = createAccess({ config, store, mailer });
  const outbox = createOutbox({ store, locked });
  const funnel = createFunnel({ store, outbox, config, request });
  const orderService = createOrders({ store, grants, access: accessService, asaas, locked, funnel });
  const newsletter = createNewsletter(config, request);
  const waitlist = createWaitlist({ config, store, locked, outbox, funnel, listmonk: newsletter.waitlist, request });
  outbox.register('crm.contato', contactJob({ store, config, funnel, request }));
  const authenticate = createAuth({ config, apiKeys, access: accessService });

  // Dados que as páginas renderizadas no servidor (src/pages/recursos) leem em Astro.locals.
  const pages = await createPages({ root, ssrEntry, locals: async () => ({ catalogo: (await products.catalog()).map(publicView), rascunhos: config.showDrafts }) });
  const knownPath = path => pages.known.has(path) || /^\/recursos\/[a-z0-9-]+\/$/.test(path);

  const context = { config, store, locked, products, grants, apiKeys, audit, asaas, access: accessService, orders: orderService, newsletter, outbox, funnel, waitlist, knownPath };
  const status = () => ({ pagamento: Boolean(asaas), sandbox: Boolean(asaas?.sandbox), acesso: accessService.enabled, email: accessService.canEmail, admin: config.admin.token.length >= 32 || config.admin.emails.size > 0 });
  const controllers = {
    health: async ({ json: reply }) => reply(200, { status: 'ok', brand: 'rogpLabs', crm: Boolean(config.crm.apiKey), gateway: Boolean(config.gateway.key), fila: { listmonk: Boolean(newsletter.waitlist), whatsapp: Boolean(config.waitlist.whatsappNumber) }, recursos: status() }),
    forms: forms(context), catalog: catalog(context), orders: orders(context), webhooks: webhooks(context), access: access(context),
    admin: { session: adminSession(context), products: adminProducts(context), customers: adminCustomers(context), keys: adminKeys(context), waitlist: adminWaitlist(context) },
  };
  const dispatch = createRouter(routes(controllers), { config, authenticate });

  const server = createServer(async (req, res) => {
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

  const retry = setInterval(() => outbox.run().catch(() => {}), 30000); retry.unref();
  const retention = setInterval(() => store.purge().catch(() => {}), 86400000); retention.unref();
  server.on('close', () => { clearInterval(retry); clearInterval(retention); });
  return { server, storage: store, products, outbox, retry: outbox.run };
}
