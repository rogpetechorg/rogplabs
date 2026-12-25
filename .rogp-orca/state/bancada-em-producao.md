# bancada-em-producao

**Etapa e resultado** Bancada publicada em produção (main 5c72d69) com autorização e1407 e correção do botão da página do curso; compra fechada até haver cobrança. Prévias do layout novo A, B e C prontas, sem escolha

**Artefato** docs/operacao.md; docs/roadmap-convites.md; .rogp-orca/STATE.md

**Verificação** Em db33e74: portão 16/16 e e2e 5/5. Em produção, 390 e 1440 px: 23 páginas por largura sem falha e botão legível nos três cursos. Cadastro completo na lista de produção não testado

**Bloqueio** Escolha do layout, aprovação para divulgar e cobrança de produção dependem do Rodolfo

**Próxima ação** Rodolfo faz o primeiro cadastro na lista, aprova o visual e escolhe A, B ou C; depois registrar a decisão e implementar as fases 1 e 2 de docs/roadmap-convites.md

**Contexto** 94161 tokens · continuar (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-24T18:22:46Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/estado-publicacao-24-12",
 "head": "183db874918aa92d478cd2d0fb3fb6c7afaa2718",
 "head_subject": "Merge pull request #29 from rogpetechorg/hotfix/texto-do-botao-no-painel",
 "dirty": [
  " M .rogp-orca/STATE.md"
 ],
 "dirty_count": 1,
 "diffstat": "1 file changed, 7 insertions(+), 5 deletions(-)",
 "fingerprint": "671014fe0e73a970",
 "recent_commits": [
  "183db87 Merge pull request #29 from rogpetechorg/hotfix/texto-do-botao-no-painel",
  "db33e74 Corrigir o texto invisível dos botões no painel do curso",
  "627df16 Merge pull request #14 from rogpetechorg/develop",
  "9b27fd9 Merge pull request #27 from rogpetechorg/feature/e2e-e-roadmap-convites",
  "3e2a125 Testar a loja no navegador e fechar a compra sem Asaas"
 ],
 "commands": [
  {
   "ts": "2026-12-24T13:16:52Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage full",
   "exit": 0,
   "head": "07c783edaf7f3d48555b2efae9b1f5e06bdcb2af",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "1cea2817da6b0988"
  },
  {
   "ts": "2026-12-24T13:27:19Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage full",
   "exit": 0,
   "head": "07c783edaf7f3d48555b2efae9b1f5e06bdcb2af",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "1cea2817da6b0988"
  },
  {
   "ts": "2026-12-24T17:07:45Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage full",
   "exit": 0,
   "head": "4804dbd2fd3354f2045b003f828198b764f17ed7",
   "client": null,
   "stage": "full",
   "summary": "16 ok, 0 falha(s)",
   "fingerprint": "fa8322374163d1b0"
  },
  {
   "ts": "2026-12-24T17:08:05Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "4804dbd2fd3354f2045b003f828198b764f17ed7",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "fa8322374163d1b0"
  },
  {
   "ts": "2026-12-24T17:09:20Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "3e2a12509a9c7311e8e38e7af53ed988d2009f44",
   "client": null,
   "stage": "pre-push",
   "summary": "15 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-24T18:18:15Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage full",
   "exit": 0,
   "head": "627df16b83627c95086ef5058005eaf061624a84",
   "client": null,
   "stage": "full",
   "summary": "16 ok, 0 falha(s)",
   "fingerprint": "857a60ad328d9cd9"
  },
  {
   "ts": "2026-12-24T18:18:33Z",
   "kind": "gate",
   "command": "python3 $HOME/.local/share/rogp-gate/bin/verify.py --stage pre-commit",
   "exit": 0,
   "head": "627df16b83627c95086ef5058005eaf061624a84",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "857a60ad328d9cd9"
  },
  {
   "ts": "2026-12-24T18:19:19Z",
   "kind": "gate",
   "command": "python3 $HOME/.local/share/rogp-gate/bin/verify.py --stage pre-push",
   "exit": 0,
   "head": "db33e74fae9497cd72e84df740cf3944359bac37",
   "client": null,
   "stage": "pre-push",
   "summary": "15 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  }
 ],
 "commands_since_previous": 0,
 "session": {
  "client": "claude",
  "orca_agent_session_id": "d882ad21-2f7c-41e8-a38c-b5c13977fb90",
  "claude_code_session_id": "a99d26a9-556a-4e91-a5d3-3443e86b9eda"
 },
 "meter": {
  "client": "claude",
  "tokens": 94161,
  "window": 1000000,
  "action": "continuar",
  "percent_of_limit": 47.1
 }
}
```
