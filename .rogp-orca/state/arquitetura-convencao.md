# arquitetura-convencao

**Etapa e resultado** Gitflow (main, develop, feature/*), estrutura por convenção em app/ config/ lib/ bin/ (PR #11) e Listmonk de stage ligado com busca restrita (PR #12), tudo em develop e em homologação

**Artefato** sem artefato

**Verificação** portão pre-push 13/13; E2E no navegador em labs.stage.rogpe.tech (12 páginas em 1440/390, fila, CRUD, admin); job listmonk.inscrever feito no Listmonk de stage real

**Bloqueio** nenhum registrado

**Próxima ação** Rodolfo aprova a release develop para main; faltam chave Asaas sandbox do rogpLabs, Twenty de stage, WHATSAPP_NUMERO, conta Listmonk com permissão de modelos para o link de acesso e datas das turmas

**Contexto** 350920 tokens · rotacao_necessaria (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-22T16:53:48Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/checkpoint-arquitetura",
 "head": "d854058dfaacba5abf8541e3bfe067d836b60b44",
 "head_subject": "Merge pull request #12 from rogpetechorg/feature/listmonk-busca-restrita",
 "dirty": [
  " M docs/operacao.md"
 ],
 "dirty_count": 1,
 "diffstat": "1 file changed, 1 insertion(+), 2 deletions(-)",
 "fingerprint": "c66a07b7a4639003",
 "recent_commits": [
  "d854058 Merge pull request #12 from rogpetechorg/feature/listmonk-busca-restrita",
  "1804354 Buscar assinante no Listmonk dentro do escopo da credencial",
  "f0ac877 Merge pull request #11 from rogpetechorg/feature/arquitetura-convencao",
  "17d797f Organizar o projeto por convenção, inspirado no Rails",
  "2e443c0 Merge pull request #10 from rogpetechorg/rodolfopeixoto/fila-lancamento"
 ],
 "commands": [
  {
   "ts": "2026-12-22T16:35:19Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "2c190723c82f855759cbfec27394e8dafee1bd4c",
   "client": null,
   "stage": "pre-commit",
   "summary": "3 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-22T16:37:26Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "2a6fe9c582d08f38ea0be51db2544d15f35965fa",
   "client": null,
   "stage": "pre-push",
   "summary": "12 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-22T16:40:41Z",
   "kind": "test",
   "command": "sed -i 's#src/scripts/attribution#app/javascript/attribution#' public/analytics.js && python3 - <<'EOF'\nimport pathlib,re,subprocess\nP=pathlib.Path\ndef w(f,s): P(f).parent.mkdir(parents=True,exist_ok=True); P(f).write_text(s)\ns=P('bin/labs.mjs').read_text()\ncmds=s[s.index('const commands = {')+len('const commands = {\\n'):s.index('\\n};\\n\\nconst help')]\ndef group(name):\n    m=re.search(rf'^  {name}:",
   "exit": 1,
   "head": "2e443c08a6cc4eda420a84503f87aa66a447399a",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "exit_reported": 0,
   "tail": "ranslate (node:internal/modules/esm/loader:438:20)\n      at afterLoad (node:internal/modules/esm/loader:506:29)\n      at ModuleLoader.loadAndTranslate (node:internal/modules/esm/loader:511:12)\n      at #getOrCreateModuleJobAfterResolve (node:internal/modules/esm/loader:564:36)\n      at afterResolve (node:internal/modules/esm/loader:611:52)\n      at ModuleLoader.getOrCreateModuleJob (node:internal/modules/esm/loader:617:12)\n      at node:internal/modules/esm/loader:636:32\n      at TracingChannel.tracePromise (node:diagnostics_channel:370:14)\n[ELIFECYCLE] Test failed. See above for more details."
  },
  {
   "ts": "2026-12-22T16:41:58Z",
   "kind": "build",
   "command": "python3 - <<'EOF'\nimport re,subprocess,pathlib\nP=pathlib.Path\ns=subprocess.check_output(['git','show','HEAD:bin/labs.mjs'],text=True)\nfor f in sorted(P('lib/tasks').glob('*.mjs')):\n    g=f.stem\n    if g=='auditoria': continue\n    m=re.search(r'^  '+g+r': \\{\\n(.*?)^  \\},$',s,re.M|re.S)\n    body=re.sub(r'^  ','',m.group(1).rstrip('\\n'),flags=re.M).replace(\"await readFile(resolve(ROOT, 'emails/acesso",
   "exit": null,
   "head": "2e443c08a6cc4eda420a84503f87aa66a447399a",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "exit_reported": 0,
   "tail": "Complete!\n\u001b[7m24\u001b[0m           {recursos.map((item, index) => (\n\u001b[7m  \u001b[0m \u001b[93m                               ~~~~~\u001b[0m\n\u001b[96mapp/views/pages/recursos/index.astro\u001b[0m:\u001b[93m24\u001b[0m:\u001b[93m26\u001b[0m - \u001b[93mwarning\u001b[0m\u001b[90m ts(7044): \u001b[0mParameter 'item' implicitly has an 'any' type, but a better type may be inferred from usage.\n\n\u001b[7m24\u001b[0m           {recursos.map((item, index) => (\n\u001b[7m  \u001b[0m \u001b[93m                         ~~~~\u001b[0m\n\nResult (25 files): \n- 0 errors\n- 0 warnings\n- 14 hints\n\n$ node test/system/site.mjs\nVerificação concluída: 18 páginas HTML, rotas, links internos, SEO, handler do servidor."
  },
  {
   "ts": "2026-12-22T16:42:45Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "2e443c08a6cc4eda420a84503f87aa66a447399a",
   "client": null,
   "stage": "pre-commit",
   "summary": "8 ok, 0 falha(s)",
   "fingerprint": "861b90c17c22b5d1"
  },
  {
   "ts": "2026-12-22T16:44:28Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "17d797f292b7dc4c614badc260a4bab3ac7afc1f",
   "client": null,
   "stage": "pre-push",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-22T16:48:24Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "f0ac8775871b20db42f53881167cdb0d779d5111",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "b1a53dfc1643e2c1"
  },
  {
   "ts": "2026-12-22T16:50:11Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "18043542464febc5e184a8e5b07f283b0f193b5d",
   "client": null,
   "stage": "pre-push",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  }
 ],
 "commands_since_previous": 8,
 "session": {
  "orca_agent_session_id": "d882ad21-2f7c-41e8-a38c-b5c13977fb90",
  "claude_code_session_id": "a99d26a9-556a-4e91-a5d3-3443e86b9eda"
 },
 "meter": {
  "client": "claude",
  "tokens": 350920,
  "window": 1000000,
  "action": "rotacao_necessaria",
  "percent_of_limit": 175.5
 }
}
```
