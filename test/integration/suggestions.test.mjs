// Pedido de teste da página inicial: validação, envio repetido, leitura e exclusão na administração.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { validateSuggestion } from '../../app/models/suggestion.mjs';
import { safeLink } from '../../app/helpers/suggestion.mjs';
import { setup, post } from '../support.mjs';

test('links: aceita http e https, completa o protocolo e recusa o resto', () => {
  assert.equal(safeLink('www.youtube.com/watch?v=1'), 'https://www.youtube.com/watch?v=1');
  assert.equal(safeLink(' http://exemplo.com/a '), 'http://exemplo.com/a');
  for (const ruim of ['javascript:alert(1)', 'data:text/html,x', 'https://a:b@exemplo.com', 'palavra', '', null, `https://exemplo.com/${'a'.repeat(500)}`]) assert.equal(safeLink(ruim), null, String(ruim));
});

test('pedido: exige texto, limita links e aceita e-mail vazio', () => {
  const base = { pergunta: 'Dá para fechar o caixa com um agente?' };
  assert.deepEqual(validateSuggestion({ ...base, links: ['exemplo.com', 'exemplo.com', ' '], formato: 'outro' }).suggestion, { ...base, links: ['https://exemplo.com/'], formato: 'qualquer', email: '' });
  assert.ok(validateSuggestion({ pergunta: 'curto' }).errors.pergunta);
  assert.ok(validateSuggestion({ ...base, links: Array.from({ length: 6 }, (_, i) => `exemplo${i}.com`) }).errors.links);
  assert.ok(validateSuggestion({ ...base, links: ['javascript:x'] }).errors.links);
  assert.ok(validateSuggestion({ ...base, email: 'x' }).errors.email);
  assert.ok(validateSuggestion({ ...base, website: 'robô' }).errors);
  assert.ok(validateSuggestion(null).errors);
});

test('envio: grava uma vez, só a administração lê e apaga', async () => {
  const { base, admin, close } = await setup();
  try {
    const key = { 'x-idempotency-key': randomUUID() }, pedido = { pergunta: 'Dá para fechar o caixa com um agente?', links: ['exemplo.com/caixa'], formato: 'video', email: 'pessoa@example.test' };
    assert.equal((await post(base, '/api/sugestoes', pedido)).status, 400);
    assert.equal((await post(base, '/api/sugestoes', { pergunta: '' }, key)).status, 422);
    assert.equal((await post(base, '/api/sugestoes', pedido, { ...key, origin: 'https://evil.test' })).status, 403);
    const first = await post(base, '/api/sugestoes', pedido, key), again = await post(base, '/api/sugestoes', pedido, key);
    assert.deepEqual([first.status, again.status], [201, 200]);
    const { referencia } = await first.json();
    assert.equal((await again.json()).referencia, referencia);
    assert.equal((await fetch(`${base}/api/admin/sugestoes`)).status, 401);
    const { sugestoes } = await (await admin('GET', '/sugestoes')).json();
    assert.equal(sugestoes.length, 1);
    assert.deepEqual(sugestoes[0].links, ['https://exemplo.com/caixa']);
    assert.equal((await admin('DELETE', `/sugestoes/${sugestoes[0].id}`)).status, 200);
    assert.equal((await admin('DELETE', `/sugestoes/${sugestoes[0].id}`)).status, 404);
  } finally { await close(); }
});
