# acessos-homologacao

**Etapa e resultado** Turmas em 11/01/2027 (PR #15), link de acesso, WhatsApp e confirmação da fila ligados em homologação

**Artefato** sem artefato

**Verificação** portão 14/14; acessos link enviado; fila dsnnf25v confirmada por e-mail em labs.stage

**Bloqueio** nenhum registrado

**Próxima ação** Chave Twenty stage, conta Listmonk produção, Asaas sandbox e webhook Chatwoot, autorizados por Rodolfo em 22/12/2026

**Contexto** 157105 tokens · registrar_e_rotacionar (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-22T18:31:07Z",
 "reason": "publish",
 "git": true,
 "branch": "develop",
 "head": "454445ee127d31697688bc299eb418a794c8845c",
 "head_subject": "Merge pull request #15 from rogpetechorg/feature/datas-das-turmas",
 "upstream": {
  "ref": "origin/develop",
  "ahead": 0,
  "behind": 0
 },
 "dirty": [],
 "dirty_count": 0,
 "diffstat": "",
 "fingerprint": "6e340b9cffb37a98",
 "recent_commits": [
  "454445e Merge pull request #15 from rogpetechorg/feature/datas-das-turmas",
  "3c264a0 Definir o início das turmas em 11/01/2027",
  "46c2f90 Merge pull request #13 from rogpetechorg/feature/checkpoint-arquitetura",
  "a3858b5 Registrar checkpoint da estrutura por convenção",
  "d854058 Merge pull request #12 from rogpetechorg/feature/listmonk-busca-restrita"
 ],
 "commands": [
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
  },
  {
   "ts": "2026-12-22T16:53:51Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "d854058dfaacba5abf8541e3bfe067d836b60b44",
   "client": null,
   "stage": "pre-commit",
   "summary": "3 ok, 0 falha(s)",
   "fingerprint": "c14265ac7a5e9fe7"
  },
  {
   "ts": "2026-12-22T16:55:35Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "a3858b59350e5c4f76df7463d7185e3c2d08be8d",
   "client": null,
   "stage": "pre-push",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-22T18:07:27Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "46c2f903183cbc99a3cc0954fbbf2f9940478ff7",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "c0818b137418c424"
  },
  {
   "ts": "2026-12-22T18:07:40Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "46c2f903183cbc99a3cc0954fbbf2f9940478ff7",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "c0818b137418c424"
  },
  {
   "ts": "2026-12-22T18:09:28Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "3c264a012f22110697850c22c5efa1363d5b5029",
   "client": null,
   "stage": "pre-push",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  }
 ],
 "commands_since_previous": 0,
 "session": {
  "orca_agent_session_id": "d882ad21-2f7c-41e8-a38c-b5c13977fb90",
  "claude_code_session_id": "a99d26a9-556a-4e91-a5d3-3443e86b9eda"
 },
 "meter": {
  "client": "claude",
  "tokens": 157105,
  "window": 1000000,
  "action": "registrar_e_rotacionar",
  "percent_of_limit": 78.6
 }
}
```
