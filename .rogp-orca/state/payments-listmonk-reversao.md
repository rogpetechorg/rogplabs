# payments-listmonk-reversao

**Etapa e resultado** Fila persiste a tentativa de opt-in, reconcilia a resposta ambígua e respeita a saída. A integração Payments suspende a concessão em disputa e restaura apenas pelo GET conciliado.

**Artefato** docs/operacao.md, test/integration/waitlist.test.mjs e test/system/payments-pilot.mjs

**Verificação** LAB-01 a LAB-10 passaram contra a69200aeb1f73a42393d8f48d79aaa69f1f49ff8, Rails 8.1.4.1 e PostgreSQL isolado. LAB-07 verificou parciais distintos de 2000 e 2900, item pendente ignorado, estorno sem identidade em revisão, as três fases de contestação, vitória, derrota e integral de 9900. Os testes Node de Listmonk cobriram falha de cadastro antes e depois do efeito, 429, perda antes e depois do envio, 503 após efeito, falha ao salvar o recibo, DOI único, consentimento e descadastro.

**Bloqueio** A consulta de membresia não prova a entrega do e-mail. Conferir o transporte ou o histórico de envio do operador antes de repetir resposta ambígua. Descadastros posteriores ao encerramento da consulta continuam no Listmonk. A confirmação de entrega e a configuração real do Listmonk ficaram fora da validação isolada.

**Próxima ação** Validar em ambiente autorizado a configuração e a evidência do transporte antes de ativar externamente.

**Contexto** 261195 tokens · rotacao_necessaria (codex)

**Perfil** rogplabs · r8 · piloto técnico de pagamentos e consentimento

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-23T15:39:59Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/payments-piloto",
 "head": "f8b754e3d46e1bb49e80c1683b97171eb9cdc5df",
 "head_subject": "Integrar piloto local do rogp-payments ao checkout",
 "dirty": [
  " M app/javascript/checkout.ts",
  " M app/jobs/listmonk.mjs",
  " M app/jobs/payments.mjs",
  " M app/services/newsletter.mjs",
  " M app/services/payments-orders.mjs",
  " M app/services/waitlist.mjs",
  " M docs/operacao.md",
  " M test/integration/payments.test.mjs",
  " M test/integration/waitlist.test.mjs",
  " M test/system/payments-pilot-fixture.mjs",
  " M test/system/payments-pilot.mjs"
 ],
 "dirty_count": 11,
 "diffstat": "11 files changed, 409 insertions(+), 76 deletions(-)",
 "fingerprint": "ee7d3b2f3d3ca2be",
 "recent_commits": [
  "f8b754e Integrar piloto local do rogp-payments ao checkout",
  "ea6c1be Merge pull request #22 from rogpetechorg/feature/retorno-hotfix-whatsapp",
  "03da279 Devolver o hotfix do WhatsApp para develop",
  "65d1e32 Merge pull request #21 from rogpetechorg/hotfix/whatsapp-por-assunto",
  "293ed46 Abrir o WhatsApp comercial em Projetos e Contato"
 ],
 "commands": [
  {
   "ts": "2026-12-23T15:13:04Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 1,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": null,
   "stage": "full",
   "summary": "13 ok, 1 falha(s): lint:js",
   "fingerprint": "2164e4e032439612",
   "tail": "lint:js: ixes applied.\nFound 1 warning.\nFound 2 infos.\nlint ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n  × Some warnings were emitted while running checks."
  },
  {
   "ts": "2026-12-23T15:23:28Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "72ef523bc6ba5aee"
  },
  {
   "ts": "2026-12-23T15:25:40Z",
   "kind": "gate",
   "command": "python3 ./verify.py --stage pre-commit",
   "exit": 0,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": null,
   "stage": "pre-commit",
   "summary": "2 ok, 0 falha(s)",
   "fingerprint": "b4b306d261536380"
  },
  {
   "ts": "2026-12-23T15:25:46Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "f8b754e3d46e1bb49e80c1683b97171eb9cdc5df",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-23T15:27:04Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "f8b754e3d46e1bb49e80c1683b97171eb9cdc5df",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-23T15:37:50Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "f8b754e3d46e1bb49e80c1683b97171eb9cdc5df",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "415ba23c03095666"
  }
 ],
 "commands_since_previous": 1,
 "session": {
  "orca_agent_session_id": "62f5b49c-588d-4772-b5a7-87f519dd174b",
  "codex_thread_id": "01a2a370-95b5-7a52-857a-cb1742a132e2"
 },
 "meter": {
  "client": "codex",
  "tokens": 261195,
  "window": 475000,
  "action": "rotacao_necessaria",
  "percent_of_limit": 130.6
 }
}
```
