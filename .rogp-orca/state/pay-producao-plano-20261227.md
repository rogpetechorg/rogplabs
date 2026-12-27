# pay-producao-plano-20261227

**Etapa e resultado** Plano combinado com a Central: Asaas sandbox em homologação e depois Pix real em produção. Loja em produção no ar (main 0b4720e), sem venda. Nada alterado em configuração

**Artefato** docs/operacao.md; app/services/payments-orders.mjs; lib/tasks/pay.mjs

**Verificação** 27/12 01:47 UTC: 8 páginas de <https://rogplabs.rogpe.tech> com 200 e healthz com pagamento false. 26/12 21:31 UTC: conta rogplabs e 4 pedidos iguais na loja e no Pay de homologação. Pausa pela conta esperada provada só em teste local com respostas simuladas. Estorno não testado em homologação

**Bloqueio** Pay de produção ainda não liberou a marca. Rodolfo decide cobrança por método, estorno e contestação, layout A, B ou C, e-mails de administração e WhatsApp

**Próxima ação** Esperar o sinal da Central (e66575eb) com o account_ref final. Janela 27/12 16h-18h de Brasília se confirmada, senão 28/12 14h-16h. Confirmar que não há pedido em andamento, gravar PAYMENTS_EXPECTED_ACCOUNT_REF em homologação, publicar, ver metodos vazio no healthz e avisar. Nunca usar labs pay desligar. Produção: Pix primeiro, só após sandbox aprovado, credencial e sim explícito de Rodolfo. Sem resposta: layout A/B/C, e-mails de administração, WhatsApp, revisão jurídica, e-mail de aviso de reembolso

**Contexto** 176086 tokens · registrar_e_rotacionar (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-27T01:49:15Z",
 "reason": "publish",
 "git": true,
 "branch": "develop",
 "head": "fddd0ab318855a8629172a071f89ef033e2415bb",
 "head_subject": "Merge pull request #34 from rogpetechorg/feature/registro-pay-25-12",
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
  "fddd0ab Merge pull request #34 from rogpetechorg/feature/registro-pay-25-12",
  "267319b Registrar a publicação de 25/12 e o aceite do ROGP Pay em homologação",
  "c4ad854 Merge pull request #32 from rogpetechorg/feature/rogp-pay",
  "3c93ed8 Integrar a compra ao ROGP Pay e abrir a loja pela conta conferida",
  "ef5e435 Merge pull request #31 from rogpetechorg/feature/kit-contexto-v1.0.0"
 ],
 "commands": [
  {
   "ts": "2026-12-25T15:52:06Z",
   "kind": "test",
   "command": "cd .; python3 - <<'E'\np='test/integration/payments.test.mjs'; s=open(p).read()\ns=s.replace(\"return Response.json({ product_ref: 'labs', environment: 'development', account_ref: 'lab', available: true });\\n      }\",\"return accountReply();\\n      }\",1)\ns=s.replace(\"  assert.equal(accountChecks, 1);\",\"  assert.equal(accountChecks, 2); // vitrine e conferência antes do envio\",1)\ni=s.index(\"test('prefl",
   "exit": null,
   "head": "ef5e435e3ae5ce685a5d5fd587f0984f3a05216e",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "exit_reported": 0,
   "tail": "` após todos os gates. A reversão para a imagem anterior verificada usa `rogp-gate heavy -- sh bin/release/promote.sh 2d65950`. O script de promoção verifica o volume `rogplabs-production-data:/app/data` antes de atualizar a imagem e precisa ser seguido de conferência da convergência, do volume e de `/healthz`.\ndocs/operacao.md:4:(ambiente do app no Dokploy). `GET /healthz` mostra o que está ligado: `recursos: { pagamento, sandbox, acesso, email, admin }`.\ndocs/operacao.md:170:A imagem roda `node bin/server.mjs` na porta 80, usuário não-root, health check em `/healthz`. No host de implantação,"
  },
  {
   "ts": "2026-12-25T15:52:35Z",
   "kind": "test",
   "command": "cd .; cat > lib/tasks/pay.mjs <<'E'\n// Liga as compras novas ao ROGP Pay: confere a conta com a credencial e grava as variáveis no Dokploy.\n// Os valores vêm do ambiente de quem roda o comando (arquivo 0600 da credencial), nunca da linha de comando.\nimport { paymentsClient } from '../../app/services/payments.mjs';\n\nexport const ajuda = [\n  'conferir [--app homologacao]              consulta a cont",
   "exit": null,
   "head": "ef5e435e3ae5ce685a5d5fd587f0984f3a05216e",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "exit_reported": 0,
   "tail": "il), `apiKeys/`, `audit/`, `links/` (links já usados), `asaasEvents/`,\nerro: defina PAYMENTS_PRODUCT_REF no ambiente (não passe o valor como argumento)\nℹ pass 63\nℹ fail 0\n M app/controllers/health.mjs\nMM app/controllers/orders.mjs\n M app/helpers/catalog.ts\nMM app/javascript/checkout.ts\nAM app/services/payments-orders.mjs\n M app/views/env.d.ts\n M app/views/pages/recursos/[id].astro\n M app/views/pages/recursos/index.astro\nMM config/application.mjs\nMM docs/operacao.md\nAM test/integration/payments.test.mjs\n M test/system/loja.mjs\n?? lib/tasks/pay.mjs\nstash@{0}: On main: loja+arquitetura 2026-12-21"
  },
  {
   "ts": "2026-12-25T17:12:59Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage full",
   "exit": 0,
   "head": "ef5e435e3ae5ce685a5d5fd587f0984f3a05216e",
   "client": null,
   "stage": "full",
   "summary": "16 ok, 0 falha(s)",
   "fingerprint": "af7350d692441372"
  },
  {
   "ts": "2026-12-25T17:13:32Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "ef5e435e3ae5ce685a5d5fd587f0984f3a05216e",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "91643089db3cc07b"
  },
  {
   "ts": "2026-12-25T17:14:24Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "3c93ed81ca1ad6883c1b8e87803a54d83c1c8a5d",
   "client": null,
   "stage": "pre-push",
   "summary": "15 ok, 0 falha(s); 4 executado(s), 11 reaproveitado(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-25T19:03:42Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage full",
   "exit": 0,
   "head": "c4ad8548cdc1b36d69b70608bb3fabe031cfe06e",
   "client": null,
   "stage": "full",
   "summary": "16 ok, 0 falha(s)",
   "fingerprint": "3233e690124c25de"
  },
  {
   "ts": "2026-12-25T19:03:44Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "c4ad8548cdc1b36d69b70608bb3fabe031cfe06e",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "3233e690124c25de"
  },
  {
   "ts": "2026-12-25T19:04:23Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "267319b97de33ef61c9e4e5ce0ef59e5372dd83f",
   "client": null,
   "stage": "pre-push",
   "summary": "15 ok, 0 falha(s); 4 executado(s), 11 reaproveitado(s)",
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
  "tokens": 176086,
  "window": 1000000,
  "action": "registrar_e_rotacionar",
  "percent_of_limit": 88.0
 }
}
```
