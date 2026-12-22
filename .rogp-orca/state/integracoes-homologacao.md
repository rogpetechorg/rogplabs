# integracoes-homologacao

**Etapa e resultado** Homologação com Asaas sandbox, Twenty, Listmonk e WhatsApp pelo Chatwoot (PR #16); conta de envio criada no Listmonk de produção

**Artefato** sem artefato

**Verificação** E2E em labs.stage: Pix e cartão pagos pelo webhook, acesso liberado, Confirmar fila e SAIR processados, crm.fila feito no Twenty; portão 14/14

**Bloqueio** nenhum registrado

**Próxima ação** Rodolfo aprova o PR #14; na publicação: chave Asaas de produção, ACCESS_SECRET/ADMIN_TOKEN, WHATSAPP_NUMERO e labs chatwoot conectar 4 --app producao

**Contexto** 240487 tokens · rotacao_necessaria (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-22T18:42:14Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/checkpoint-integracoes",
 "head": "e68ff1d48fda2450e1a68dfc84884ec19a427f0e",
 "head_subject": "Merge pull request #16 from rogpetechorg/feature/whatsapp-automatico",
 "dirty": [],
 "dirty_count": 0,
 "diffstat": "",
 "fingerprint": "6e340b9cffb37a98",
 "recent_commits": [
  "e68ff1d Merge pull request #16 from rogpetechorg/feature/whatsapp-automatico",
  "8597c82 Processar mensagens do WhatsApp da fila pelo webhook do Chatwoot",
  "454445e Merge pull request #15 from rogpetechorg/feature/datas-das-turmas",
  "3c264a0 Definir o início das turmas em 11/01/2027",
  "46c2f90 Merge pull request #13 from rogpetechorg/feature/checkpoint-arquitetura"
 ],
 "commands": [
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
  },
  {
   "ts": "2026-12-22T18:37:55Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "454445ee127d31697688bc299eb418a794c8845c",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "d49b47c38d01f355"
  },
  {
   "ts": "2026-12-22T18:38:12Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "454445ee127d31697688bc299eb418a794c8845c",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "09fcb7cb4d9f4f8d"
  },
  {
   "ts": "2026-12-22T18:39:16Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "8597c8275cc64ff8cc1afbaebb4e5dcbfd8a321e",
   "client": null,
   "stage": "pre-push",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  }
 ],
 "commands_since_previous": 3,
 "session": {
  "orca_agent_session_id": "d882ad21-2f7c-41e8-a38c-b5c13977fb90",
  "claude_code_session_id": "a99d26a9-556a-4e91-a5d3-3443e86b9eda"
 },
 "meter": {
  "client": "claude",
  "tokens": 240487,
  "window": 1000000,
  "action": "rotacao_necessaria",
  "percent_of_limit": 120.2
 }
}
```
