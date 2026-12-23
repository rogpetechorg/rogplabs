# direcao-bancada

**Etapa e resultado** Direção C, Bancada, aplicada em home, radar, recursos, compra e área do membro, com fotos do banco e capturas reais

**Artefato** DESIGN.md e docs/decisoes/2026-12-23-direcao-bancada.md

**Verificação** Portão full aprovado; Chromium local em 390 e 1440 px, 320 px sem estouro, contraste, teclado, erros de fila e compra, área do membro com dados simulados

**Bloqueio** Chave sandbox do Asaas aguarda troca

**Próxima ação** Aceite do Rodolfo em homologação até 25/12; depois o PR 14

**Contexto** 216814 tokens · rotacao_necessaria (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-23T15:23:53Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/direcao-c-bancada",
 "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
 "head_subject": "Merge pull request #22 from rogpetechorg/feature/retorno-hotfix-whatsapp",
 "dirty": [
  " M .<usuario>/STATE.md",
  " M DESIGN.md",
  " M app/assets/stylesheets/global.css",
  " M app/assets/stylesheets/home.css",
  " M app/assets/stylesheets/recursos.css",
  " M app/views/components/CourseTabs.astro",
  " M app/views/components/RadarCard.astro",
  "D  app/views/components/RecursoFicha.astro",
  " M app/views/components/WaitlistForm.astro",
  " M app/views/layouts/BaseLayout.astro",
  " M app/views/pages/acesso/index.astro",
  " M app/views/pages/index.astro",
  " M app/views/pages/radar/[slug].astro",
  " M app/views/pages/radar/index.astro",
  " M app/views/pages/recursos/[id].astro",
  " M app/views/pages/recursos/index.astro",
  " M docs/design-decision.json",
  " M package.json",
  " M pnpm-lock.yaml",
  " M public/favicon.svg",
  "D  public/fotos/rodolfo-estudio-abertura.jpg",
  "D  public/fotos/rodolfo-estudio-abertura.webp",
  "D  public/fotos/rodolfo-estudio-autor.jpg",
  "D  public/fotos/rodolfo-estudio-autor.webp",
  " M public/rogplabs-social-card.png",
  " M public/rogplabs-social-card.svg",
  "?? app/helpers/captures.ts",
  "?? app/javascript/filters.ts",
  "?? app/javascript/member.ts",
  "?? app/views/components/Captura.astro",
  "?? docs/decisoes/2026-12-23-direcao-bancada.md",
  "?? public/capturas/"
 ],
 "dirty_count": 32,
 "diffstat": "26 files changed, 719 insertions(+), 778 deletions(-)",
 "fingerprint": "398057cdf7b903e4",
 "recent_commits": [
  "ea6c1be Merge pull request #22 from rogpetechorg/feature/retorno-hotfix-whatsapp",
  "03da279 Devolver o hotfix do WhatsApp para develop",
  "65d1e32 Merge pull request #21 from rogpetechorg/hotfix/whatsapp-por-assunto",
  "293ed46 Abrir o WhatsApp comercial em Projetos e Contato",
  "db5710f Merge pull request #20 from rogpetechorg/feature/whatsapp-por-assunto"
 ],
 "commands": [
  {
   "ts": "2026-12-23T15:11:06Z",
   "kind": "build",
   "command": "cd .\nsed -i 's/ de braços cruzados, na sala onde grava\\./ de braços cruzados./' app/views/pages/index.astro\ncat > app/javascript/member.ts <<'E'\n// Área do membro: trilho com aulas e recursos, player, abas (Aula, Prompts, Arquivos) e progresso por navegador.\nimport { wireCopy } from './checkout';\n\ninterface Aula { titulo: string; video: string; duracao?: string; resumo?: string }\ninterface Prompt ",
   "exit": null,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "exit_reported": 0,
   "tail": "ength}</span></button>)}\n\u001b[7m  \u001b[0m \u001b[93m                                                                                                                                        ~~~~\u001b[0m\n\u001b[96mapp/views/pages/recursos/index.astro\u001b[0m:\u001b[93m10\u001b[0m:\u001b[93m41\u001b[0m - \u001b[93mwarning\u001b[0m\u001b[90m ts(7044): \u001b[0mParameter 'item' implicitly has an 'any' type, but a better type may be inferred from usage.\n\n\u001b[7m10\u001b[0m const tipos = [...new Map(recursos.map((item) => [item.tipo, item.tipoLabel]))];\n\u001b[7m  \u001b[0m \u001b[93m                                        ~~~~\u001b[0m\n\nResult (25 files): \n- 0 errors\n- 0 warnings\n- 14 hints"
  },
  {
   "ts": "2026-12-23T15:11:23Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": null,
   "stage": "pre-commit",
   "summary": "2 ok, 0 falha(s)",
   "fingerprint": "d29d27e4d9c3ed8d"
  },
  {
   "ts": "2026-12-23T15:12:48Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 1,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": null,
   "stage": "full",
   "summary": "13 ok, 1 falha(s): lint:js",
   "fingerprint": "d29d27e4d9c3ed8d",
   "tail": "lint:js: ixes applied.\nFound 1 warning.\nFound 2 infos.\nlint ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n  × Some warnings were emitted while running checks."
  },
  {
   "ts": "2026-12-23T15:15:17Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "f3d7a16dcf0e0a13"
  },
  {
   "ts": "2026-12-23T15:15:59Z",
   "kind": "build",
   "command": "cd .; S=<tmp>\nsed -E 's# · <fora-do-projeto> ]*##; s# · logs em <fora-do-projeto>; s# em <fora-do-projeto> ]*##' $S/gate.log > $S/cap/portao.txt; grep -c <fora-do-projeto> $S/cap/portao.txt\nsed -i \"s#portao-local.md',1,20)#portao-local.md',1,13)#\" $S/caps.cjs\nnode $S/caps.cjs $PWD/.launch-local/tools $(cat $S/chrome) $S/cap\nfor n in portao-local checkpoint permissoes testes rotas roteiro; do magic",
   "exit": 0,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "tail": "</p>\n          <div data-player hidden></div>\n          <div data-conteudo hidden>\n            <div class=\"membro-abas\">\n              <div role=\"tablist\" aria-label=\"Conteúdo do recurso\">\n                <button type=\"button\" role=\"tab\" id=\"aba-aula\" data-aba=\"aula\" aria-selected=\"true\">Aula</button>\n                <button type=\"button\" role=\"tab\" id=\"aba-prompts\" data-aba=\"prompts\" aria-selected=\"false\" tabindex=\"-1\">Prompts</button>\n404.astro\nacesso\nadmin\ncontato.astro\nindex.astro\nllms.txt.ts\nprivacidade.astro\nprojetos.astro\nradar\nrecursos\nregistro\nrobots.txt.ts\nsitemap.xml.ts\ntermos.astro"
  },
  {
   "ts": "2026-12-23T15:18:56Z",
   "kind": "build",
   "command": "cd .; S=<tmp>; T=$PWD/.launch-local/tools; X=$(cat $S/chrome)\ncat >> app/assets/stylesheets/recursos.css <<'E'\nE\npython3 - <<'E'\np='app/assets/stylesheets/recursos.css';s=open(p).read()\ns=s.replace(\".field-error {\\n\",\".field > legend { margin-bottom: 0.5rem; }\\n\\n.field-error {\\n\",1);open(p,'w').write(s)\np='app/assets/stylesheets/global.css';s=open(p).read()\ns=s.replace(\".contact-trap {\\n\",\"\"\".con",
   "exit": 0,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "tail": "build=0\n596859 node bin/server.mjs"
  },
  {
   "ts": "2026-12-23T15:22:22Z",
   "kind": "build",
   "command": "cd .; S=<tmp>; T=$PWD/.launch-local/tools; X=$(cat $S/chrome)\ncat > docs/decisoes/2026-12-23-direcao-bancada.md <<'E'\n# Direção C, Bancada, escolhida por Rodolfo (23/12/2026)\n\nPergunta e resposta originais, no evento e1024 da caixa de mensagens do Orca, em 23/12/2026 às 15:00:08 UTC:\n\n```text\nQual direção visual fica no rogpLabs (pranchas A, B e C enviadas antes)? → C, Bancada\n```\n\nA escolha vale ",
   "exit": 0,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": "claude",
   "session": "a99d26a9-556a-4e91-a5d3-3443e86b9eda",
   "tail": "omo critério de aceite\",\"Escopo antes do prompt\",true,true,\"1 de 3 concluídas neste navegador\",\"Pré-venda: a primeira aula é libe\ncompra [[\"Informe seu nome completo\",\"Informe um e-mail válido, como [removido]\",\"Informe os 11 dígitos do CPF ou os 14 do CNPJ\",\"Confirme que\nreflow320 {\"/\":320,\"/radar/\":320,\"/radar/coding-com-gates/\":320,\"/recursos/\":320,\"/recursos/kit-prompts-operacionais/\":320,\"/acesso/\":320,\"/contato/\":\nfila erro e sucesso [[\"Informe seu nome.\",\"Informe um e-mail válido, como [removido]\",\"Escolha e-mail, WhatsApp ou os dois.\"],\"fila-nome\",\"Voc\ncontraste [{},[]]\n24"
  },
  {
   "ts": "2026-12-23T15:23:53Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "ea6c1beaf6ef0bcd50c6e6e25cedc273ae9d5728",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "3870a3c29914fe05"
  }
 ],
 "commands_since_previous": 5,
 "session": {
  "orca_agent_session_id": "d882ad21-2f7c-41e8-a38c-b5c13977fb90",
  "claude_code_session_id": "a99d26a9-556a-4e91-a5d3-3443e86b9eda"
 },
 "meter": {
  "client": "claude",
  "tokens": 216814,
  "window": 1000000,
  "action": "rotacao_necessaria",
  "percent_of_limit": 108.4
 }
}
```
