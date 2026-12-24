# direcao-referencias

**Etapa e resultado** Direção das referências Thoughtworks aplicada à home e tokens globais (2c19072, PR #10)

**Artefato** sem artefato

**Verificação** verify.py pre-push 12/12; build real em 1440/390 sem overflow nem erro de console em /, /recursos/, /radar/

**Bloqueio** nenhum registrado

**Próxima ação** Apontar o app de homologação do Dokploy (pkEMlsCOWrAxCotpNx6h8, labs.stage.rogpe.tech, hoje no repo antigo rogpe-labs/develop sem volume) para rogpetechorg/rogplabs na branch rodolfopeixoto/fila-lancamento com DATA_DIR+volume, PORT=8080, PUBLIC_ORIGIN; deploy e QA; produção só com merge do Rodolfo

**Contexto** 194808 tokens · registrar_e_rotacionar (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-22T14:21:54Z",
 "reason": "publish",
 "git": true,
 "branch": "rodolfopeixoto/fila-lancamento",
 "head": "2c190723c82f855759cbfec27394e8dafee1bd4c",
 "head_subject": "Aplicar a direção visual das referências escolhidas por Rodolfo",
 "dirty": [],
 "dirty_count": 0,
 "diffstat": "",
 "fingerprint": "6e340b9cffb37a98",
 "recent_commits": [
  "2c19072 Aplicar a direção visual das referências escolhidas por Rodolfo",
  "8f678da Registrar checkpoint da fila do lançamento",
  "148ed19 Abrir a fila do lançamento e a pré-venda dos três cursos",
  "8af3551 Organizar o servidor por convenção e abrir a loja com CRUD, papéis e Asaas",
  "0cacabe Merge pull request #8 from rogpetechorg/rodolfopeixoto/gate-local"
 ],
 "commands": [
  {
   "ts": "2026-12-22T10:44:38Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "8f678da26c071a8c99c928f81c0bb1aa9fba0946",
   "client": null,
   "stage": "pre-push",
   "summary": "12 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-22T14:11:27Z",
   "kind": "build",
   "command": "command grep -n \"\\\"build\\\"\\|\\\"start\\\"\\|\\\"dev\\\"\" package.json; pnpm build 2>&1 | tail -8",
   "exit": null,
   "head": "8f678da26c071a8c99c928f81c0bb1aa9fba0946",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "exit_reported": 0,
   "tail": "11:    \"dev\": \"astro dev --host 0.0.0.0\",\n12:    \"build\": \"astro build\",\n13:    \"start\": \"node server/index.mjs\",\n11:11:26   ├─ /termos/index.html (+4ms) \n11:11:26   ├─ /index.html (+9ms) \n11:11:26 ✓ Completed in 1.03s.\n\n11:11:26 [build] Rearranging server assets...\n11:11:26 [build] ✓ Completed in 8.49s.\n11:11:26 [build] Server built in 17.74s\n11:11:26 [build] Complete!"
  },
  {
   "ts": "2026-12-22T14:13:36Z",
   "kind": "build",
   "command": "SP=<tmp> && pnpm build >/dev/null 2>&1; echo build $?; pkill -f \"node server/index.mjs\" ; sleep 1; (PORT=4417 HOST=127.0.0.1 DATA_DIR=$SP/data-d WHATSAPP_NUMERO=5521999990000 nohup node server/index.mjs > $SP/server.log 2>&1 &); sleep 2; cd $SP/qa && sed -i \"s|await p.goto('http://localhost:4417'+path,{waitUntil:'networkidle'});|await p.goto('http://localhost:4417'+path,{waitUntil:'networkidle'});",
   "exit": 144,
   "head": "8f678da26c071a8c99c928f81c0bb1aa9fba0946",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "tail": "Exit code 144\nbuild 0"
  },
  {
   "ts": "2026-12-22T14:19:06Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 1,
   "head": "8f678da26c071a8c99c928f81c0bb1aa9fba0946",
   "client": null,
   "stage": "full",
   "summary": "12 ok, 1 falha(s): lint:markdown",
   "fingerprint": "09107b8593afd823",
   "tail": "lint:markdown: ncias.md:9:6: [MD034] URL without angle brackets or link formatting: 'https://www.thoughtworks.com/' [*]\n\nIssues: Found 5 issues in 1/66 files (178ms)\nRun `rumdl fmt` to automatically fix all 5 issues"
  },
  {
   "ts": "2026-12-22T14:19:21Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "8f678da26c071a8c99c928f81c0bb1aa9fba0946",
   "client": null,
   "stage": "pre-commit",
   "summary": "2 ok, 0 falha(s)",
   "fingerprint": "938cef0ec2eda29e"
  },
  {
   "ts": "2026-12-22T14:19:36Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 1,
   "head": "8f678da26c071a8c99c928f81c0bb1aa9fba0946",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 1 falha(s): lint:whitespace",
   "fingerprint": "7ff7e3e81d4a6709",
   "tail": "lint:whitespace: src/styles/global.css:1350: trailing whitespace.\n+  \nsrc/styles/global.css:1356: trailing whitespace.\n+"
  },
  {
   "ts": "2026-12-22T14:19:45Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "8f678da26c071a8c99c928f81c0bb1aa9fba0946",
   "client": null,
   "stage": "pre-commit",
   "summary": "5 ok, 0 falha(s)",
   "fingerprint": "83a85d805115495d"
  },
  {
   "ts": "2026-12-22T14:21:46Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "2c190723c82f855759cbfec27394e8dafee1bd4c",
   "client": null,
   "stage": "pre-push",
   "summary": "12 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  }
 ],
 "commands_since_previous": 5,
 "session": {
  "orca_agent_session_id": "d882ad21-2f7c-41e8-a38c-b5c13977fb90",
  "claude_code_session_id": "a99d26a9-556a-4e91-a5d3-3443e86b9eda"
 },
 "meter": {
  "client": "claude",
  "tokens": 194808,
  "window": 1000000,
  "action": "registrar_e_rotacionar",
  "percent_of_limit": 97.4
 }
}
```
