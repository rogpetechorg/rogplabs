// CLI do Dokploy exige DOKPLOY_TOKEN no ambiente ou via cofre da VPS Linux, sem fallback de macOS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const labsBin = fileURLToPath(new URL('../../bin/labs.mjs', import.meta.url));
const dokploySource = readFileSync(new URL('../../lib/cli/dokploy.mjs', import.meta.url), 'utf8');

test('dokploy não usa fallback do Chaves do macOS', () => {
  assert.doesNotMatch(dokploySource, /darwin|find-generic-password|keychain/i);
});

test('publicação sem DOKPLOY_TOKEN orienta ambiente ou cofre da VPS Linux', () => {
  const cleanEnv = { ...process.env };
  delete cleanEnv.DOKPLOY_TOKEN;
  assert.throws(
    () => execFileSync(process.execPath, [labsBin, 'app', 'publicar', '--app', 'homologacao'], { env: cleanEnv, encoding: 'utf8', stdio: 'pipe' }),
    error => {
      assert.equal(error.status, 1);
      assert.match(error.stderr, /DOKPLOY_TOKEN/);
      assert.match(error.stderr, /cofre da VPS Linux/);
      return true;
    },
  );
});
