// As convenções da arquitetura valem por teste: toda ação tem rota, toda rota tem ação e toda tarefa tem ajuda.
import test from 'node:test';
import assert from 'node:assert/strict';
import { routes } from '../../config/routes.mjs';
import { createRouter } from '../../lib/http/router.mjs';
import { instantiate, loadModules } from '../../lib/autoload.mjs';

const directory = path => new URL(`../../${path}/`, import.meta.url);

test('cada ação de controller tem uma rota e cada rota tem uma ação', async () => {
  const controllers = await instantiate(directory('app/controllers'), { config: {}, newsletter: {}, products: {}, access: {} });
  const actions = Object.entries(controllers).flatMap(([name, controller]) => Object.keys(controller).map(action => `${name}#${action}`));
  assert.deepEqual([...new Set(routes.map(([, , target]) => target))].sort(), actions.sort());
});

test('rota com nome errado impede o servidor de subir', () => {
  assert.throws(() => createRouter([['GET', '/x', 'admin/nada#index']], {}, {}), /rota sem ação: admin\/nada#index/);
});

test('cada grupo do CLI explica o próprio uso', async () => {
  const tasks = await loadModules(directory('lib/tasks'));
  assert.ok(Object.keys(tasks).length >= 11);
  for (const [name, { ajuda }] of Object.entries(tasks)) assert.ok(ajuda?.length, name);
});
