import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createSlots } from '../../lib/slots.mjs';

async function open(t, options) {
  const dir = await mkdtemp(join(tmpdir(), 'vagas-')), path = join(dir, 'vagas.sqlite');
  const opened = [createSlots(path, options), createSlots(path, options)];
  t.after(async () => { for (const slots of opened) slots.close(); await rm(dir, { recursive: true, force: true }); });
  return { path, opened };
}

test('duas instâncias sobre o mesmo arquivo somam as vagas, e a liberada passa para quem espera', async t => {
  const { opened: [a, b] } = await open(t, { max: 10, leaseMs: 45000 });
  const taken = await Promise.all(Array.from({ length: 24 }, (_, i) => (i % 2 ? a : b).acquire(`pedido-${i}`, 0)));
  assert.equal(taken.filter(Boolean).length, 10);
  const waiting = b.acquire('pedido-novo', 5000);
  taken.find(Boolean).release();
  assert.ok(await waiting);
  assert.equal(await a.acquire('pedido-outro', 0), null);
});

test('processo que cai segura a vaga só até o prazo; renovar adia e o mesmo pedido retoma a sua', async t => {
  const options = { max: 1, leaseMs: 45000 };
  const { path, opened: [slots] } = await open(t, options);
  let offset = 0; const now = Date.now;
  t.mock.method(Date, 'now', () => now() + offset);
  const child = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { createSlots } from ${JSON.stringify(new URL('../../lib/slots.mjs', import.meta.url).href)};
     const slot = await createSlots(${JSON.stringify(path)}, ${JSON.stringify(options)}).acquire('caiu', 0);
     process.kill(process.pid, slot ? 'SIGKILL' : 'SIGTERM');`]);
  assert.equal(child.signal, 'SIGKILL');
  assert.equal(await slots.acquire('outro', 0), null);
  const resumed = await slots.acquire('caiu', 0);
  assert.ok(resumed);
  offset = 40000; resumed.renew();
  offset = 60000;
  assert.equal(await slots.acquire('outro', 0), null);
  offset = 86000;
  const next = await slots.acquire('outro', 0);
  assert.ok(next);
  resumed.release(); // quem perdeu o prazo não solta a vaga de outro
  assert.equal(await slots.acquire('terceiro', 0), null);
});
