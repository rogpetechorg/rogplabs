# payments-piloto

**Etapa e resultado** Adaptador v1 com emissor persistido e PAYMENTS_ENABLED desligado por padrão. O checkout conserva a posse antes do POST e os efeitos são reaplicáveis por pedido.

**Artefato** docs/operacao.md e test/system/payments-pilot.mjs

**Verificação** LAB-01 a LAB-10 passaram contra Payments 7cb67d9009bf2ea70ebff330b8385ce1a3d7059b, Rails 8.1.4.1 e PostgreSQL 16 em loopback. Snapshot dos arquivos do Payments com SHA-256 6c8409d9c179b35a5a40c83abf4dcde57355ac4cb4f59642a9dbb6f2d905d2a0. Sete cobranças Labs, oito registros de provedor contando outra marca e um reenvio auditado. O caso de reinício manteve uma concessão, uma intenção de e-mail e uma conversão.

**Bloqueio** A conta recebedora e o ambiente são vinculados à credencial e ao segredo no Payments. O envelope v1 não inclui identificador de conta. A fidelidade do transporte HTTPS externo, o provedor real e a confirmação idempotente do Listmonk ficaram fora da prova local. As políticas de parcial e contestação exigem aprovação para uso comercial.

**Próxima ação** Revisar as lacunas do contrato e aprovar conta, destino, política comercial e entrega antes de propor ativação externa.

**Contexto** 147536 tokens · continuar (codex)

**Perfil** rogplabs · r8 · piloto técnico de pagamentos

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-23T15:24:21Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/payments-piloto",
 "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
 "head_subject": "Merge pull request #22 from rogpetechorg/feature/retorno-hotfix-whatsapp",
 "dirty": [
  " M app/controllers/orders.mjs",
  " M app/controllers/webhooks.mjs",
  " M app/javascript/checkout.ts",
  " M app/mailers/access-mailer.mjs",
  " M app/models/grant.mjs",
  " M app/models/order.mjs",
  " M app/services/access.mjs",
  " M app/services/funnel.mjs",
  " M config/application.mjs",
  " M config/environment.mjs",
  " M config/routes.mjs",
  " M docs/operacao.md",
  " M test/support.mjs",
  "?? app/jobs/payments.mjs",
  "?? app/services/payments-orders.mjs",
  "?? app/services/payments.mjs",
  "?? test/integration/payments.test.mjs",
  "?? test/system/payments-pilot-fixture.mjs",
  "?? test/system/payments-pilot.mjs"
 ],
 "dirty_count": 19,
 "diffstat": "13 files changed, 226 insertions(+), 50 deletions(-)",
 "fingerprint": "e8183e806af06aea",
 "recent_commits": [
  "ea6c1be Merge pull request #22 from rogpetechorg/feature/retorno-hotfix-whatsapp",
  "03da279 Devolver o hotfix do WhatsApp para develop",
  "65d1e32 Merge pull request #21 from rogpetechorg/hotfix/whatsapp-por-assunto",
  "293ed46 Abrir o WhatsApp comercial em Projetos e Contato",
  "db5710f Merge pull request #20 from rogpetechorg/feature/whatsapp-por-assunto"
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
  }
 ],
 "commands_since_previous": null,
 "session": {
  "orca_agent_session_id": "62f5b49c-588d-4772-b5a7-87f519dd174b",
  "codex_thread_id": "01a2a370-95b5-7a52-857a-cb1742a132e2"
 },
 "meter": {
  "client": "codex",
  "tokens": 147536,
  "window": 475000,
  "action": "continuar",
  "percent_of_limit": 73.8
 }
}
```
