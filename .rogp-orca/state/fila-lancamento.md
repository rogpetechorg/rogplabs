# fila-lancamento

**Etapa e resultado** Fila do lançamento, consentimentos, outbox, eventos, UTM, WhatsApp SAIR e pré-venda dos três cursos no PR #10 (148ed19), empilhado no PR #9

**Artefato** sem artefato

**Verificação** verify.py aprovado 13/13 (30 testes); navegador 1440/390 com build real: validação acessível, posições #1 e #2, link de indicação, wa.me só com consentimento, posição após recarregar, /clinica 404, console limpo

**Bloqueio** nenhum registrado

**Próxima ação** Rodolfo escolhe a direção A/B/C e as datas de início dos cursos; com credenciais (Asaas sandbox, Listmonk stage, Twenty stage, WHATSAPP_NUMERO) configurar homologação e fazer o aceite até 25/12

**Contexto** 256721 tokens · rotacao_necessaria (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-22T10:43:33Z",
 "reason": "publish",
 "git": true,
 "branch": "rodolfopeixoto/fila-lancamento",
 "head": "148ed19a6be39a98f0ab77f47f18611ee01b7a20",
 "head_subject": "Abrir a fila do lançamento e a pré-venda dos três cursos",
 "dirty": [],
 "dirty_count": 0,
 "diffstat": "",
 "fingerprint": "6e340b9cffb37a98",
 "recent_commits": [
  "148ed19 Abrir a fila do lançamento e a pré-venda dos três cursos",
  "8af3551 Organizar o servidor por convenção e abrir a loja com CRUD, papéis e Asaas",
  "0cacabe Merge pull request #8 from rogpetechorg/rodolfopeixoto/gate-local",
  "db6c908 Registrar checkpoint do portão local",
  "133139a Instalar o portão local do kit e aprová-lo no rogpLabs"
 ],
 "commands": [
  {
   "ts": "2026-12-21T14:46:11Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "8af35518830333d4796983c8793d1314a27b26c6",
   "client": null,
   "stage": "pre-push",
   "summary": "12 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-22T10:32:48Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 1,
   "head": "8af35518830333d4796983c8793d1314a27b26c6",
   "client": null,
   "stage": "full",
   "summary": "12 ok, 1 falha(s): lint:js",
   "fingerprint": "92256e6ae3169d33",
   "tail": "lint:js: in 100ms. No fixes applied.\nFound 3 warnings.\nlint ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n  × Some warnings were emitted while running checks."
  },
  {
   "ts": "2026-12-22T10:33:54Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 1,
   "head": "8af35518830333d4796983c8793d1314a27b26c6",
   "client": null,
   "stage": "full",
   "summary": "12 ok, 1 falha(s): tests:node",
   "fingerprint": "4c3d8a9490c1994b",
   "tail": "tests:node: eratedMessage: true,\n    code: 'ERR_ASSERTION',\n    actual: 'pendente',\n    expected: 'feito',\n    operator: 'strictEqual',\n    diff: 'simple'\n  }\n[ELIFECYCLE] Test failed. See above for more details."
  },
  {
   "ts": "2026-12-22T10:35:03Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "8af35518830333d4796983c8793d1314a27b26c6",
   "client": null,
   "stage": "full",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "38f668726e0cdb17"
  },
  {
   "ts": "2026-12-22T10:40:35Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 1,
   "head": "8af35518830333d4796983c8793d1314a27b26c6",
   "client": null,
   "stage": "full",
   "summary": "12 ok, 1 falha(s): tests:node",
   "fingerprint": "cf8c640438d43b2d",
   "tail": "tests:node: rectory not empty, rmdir '<tmp>'] { errno: -39, code: 'ENOTEMPTY', syscall: 'rmdir', path: '<tmp>' }\n[ELIFECYCLE] Test failed. See above for more details."
  },
  {
   "ts": "2026-12-22T10:42:13Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "8af35518830333d4796983c8793d1314a27b26c6",
   "client": null,
   "stage": "full",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "59798c4d55862893"
  },
  {
   "ts": "2026-12-22T10:42:21Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "8af35518830333d4796983c8793d1314a27b26c6",
   "client": null,
   "stage": "pre-commit",
   "summary": "6 ok, 0 falha(s)",
   "fingerprint": "83eacc29ee3689cb"
  },
  {
   "ts": "2026-12-22T10:43:09Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "148ed19a6be39a98f0ab77f47f18611ee01b7a20",
   "client": null,
   "stage": "pre-push",
   "summary": "12 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  }
 ],
 "commands_since_previous": null,
 "session": {
  "orca_agent_session_id": "d882ad21-2f7c-41e8-a38c-b5c13977fb90",
  "claude_code_session_id": "a99d26a9-556a-4e91-a5d3-3443e86b9eda"
 },
 "meter": {
  "client": "claude",
  "tokens": 256721,
  "window": 1000000,
  "action": "rotacao_necessaria",
  "percent_of_limit": 128.4
 }
}
```
