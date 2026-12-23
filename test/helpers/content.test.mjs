// Links do WhatsApp comercial: número confirmado e mensagem genérica com o assunto do contato.
import assert from 'node:assert/strict';
import test from 'node:test';
import { whatsappUrl } from '../../app/helpers/content.ts';

test('WhatsApp comercial: número e mensagem com assunto sobrevivem à codificação', () => {
  const url = new URL(whatsappUrl('dúvida sobre IA & código #1'));
  assert.equal(url.origin + url.pathname, 'https://wa.me/5511994611588');
  assert.equal(url.searchParams.get('text'), 'Olá! Vim pelo site do rogpLabs. Assunto: dúvida sobre IA & código #1.');
  assert.equal(url.hash, '');
});
