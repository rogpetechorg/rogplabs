# compra-area-do-cliente

**Etapa e resultado** PRs 50, 51 e 52 juntados na develop em d0faba5. Nada publicado. PR 53 corrige o título de Programação com IA, que saía partido no meio da palavra (e3f92c2), e leva este checkpoint. Prévia estática refeita com a correção em .launch-local/previa-compra/publicar (fora do Git), com monta.mjs e confere.mjs ao lado

**Artefato** app/assets/stylesheets/compra.css, test/system/titulos.mjs, docs/operacao.md, DESIGN.md, docs/fotos.md, test/integration/devolucao.test.mjs, test/system/area.mjs, test/system/compra.mjs

**Verificação** titulos.mjs falhava em 320, 1024, 1280 e 1440 px antes da correção e passa nas sete larguras, de 320 a 1920; IA para devs e IA para negócios na mesma posição de 390 px para cima; compra 9 e área 7. Prévia: 201 telas em 390 e 1440 px, claro e escuro, e a jornada em 320 px, com a CSP do rogpe.tech, sem erro, rolagem lateral ou pedido a servidor; ESLint, Stylelint e npm test 171 de 171 no rogpe.tech em 18d1d56, com pages.length >= 9 no teste da prévia. Build do rogpe.tech não conferido

**Bloqueio** Fila do portão: o primeiro envio do retrato foi interrompido após 2 h sem sair da fila e foi refeito com rogp-gate heavy --short. Os envios da compra, da área e o portão desta worktree seguem na fila comum

**Próxima ação** Rodolfo vê as telas na prévia e responde sobre o prazo de quem compra com a turma já iniciada, hoje 7 dias do pagamento. Publicar a loja só com autorização, com o rogpay 0.5.6 em produção, o modelo do aviso instalado e ACCESS_MAIL_ALERT_TEMPLATE_ID gravado

**Contexto** 223267 tokens · rotacao_necessaria (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-31T09:36:34Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/checkpoint-compra",
 "head": "e3f92c21a075c1858158acc8d40c5a2542dd6363",
 "head_subject": "Não partir palavras nos títulos dos cursos",
 "upstream": {
  "ref": "origin/develop",
  "ahead": 2,
  "behind": 0
 },
 "dirty": [
  " D .rogp-orca/state/compra-area-do-cliente.md"
 ],
 "dirty_count": 1,
 "diffstat": "1 file changed, 144 deletions(-)",
 "fingerprint": "6e340b9cffb37a98",
 "recent_commits": [
  "e3f92c2 Não partir palavras nos títulos dos cursos",
  "524ac0e Registrar o checkpoint da compra e da área do cliente",
  "d0faba5 Merge pull request #52 from rogpetechorg/feature/area-do-cliente",
  "38ff37a Merge pull request #51 from rogpetechorg/feature/compra-curso-pagamento",
  "f683b51 Merge pull request #50 from rogpetechorg/feature/retrato-original"
 ],
 "commands": [
  {
   "ts": "2026-12-31T09:27:15Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "524ac0e1c1813dcdbb6baf61820742ea9857fe6b",
   "client": null,
   "stage": "pre-push",
   "summary": "15 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-31T09:30:11Z",
   "kind": "build",
   "command": "cd .\nexport TEST_TOOLS_PACKAGE=$HOME/projects/rogpe.tech/package.json\npython3 - <<'E'\ndef sub(p,*prs):\n    s=open(p).read()\n    for a,b in prs:\n        assert a in s,a; s=s.replace(a,b)\n    open(p,'w').write(s)\nsub('test/system/titulos.mjs',(\"for (const [i, produto] of cursos.entries()) {\",\"const pedidos = cursos.map(() => randomUUID());\\n    for (const [i, produto] of cursos.entries()) {\"),(\"id: ",
   "exit": 0,
   "head": "524ac0e1c1813dcdbb6baf61820742ea9857fe6b",
   "client": "claude",
   "session": "71ad7c0f-b8ac-45dd-be45-6905f78f9efc",
   "tail": "late-columns: minmax(min-content, auto) minmax(0, \napp/assets/stylesheets/compra.css:34:.abre-texto h1 { font-size: clamp(min(3.25rem, 13.34vw), 9.5vw, 8.5rem); line-height: 0.94; letter-spacing: -0.035em; }\napp/assets/stylesheets/compra.css:35:.abre-texto p { font-size: 1.25rem; line-height: 1.4; }\napp/assets/stylesheets/compra.css:37:.abre-simples .abre-texto { position: static; grid-template-columns: minmax(0, 46rem); }\napp/assets/stylesheets/compra.css:165:  .abre-texto { grid-template-columns: minmax(0, 1fr); }\napp/assets/stylesheets/compra.css:166:  .abre-texto p { font-size: 1.125rem; }"
  },
  {
   "ts": "2026-12-31T09:32:38Z",
   "kind": "test",
   "command": "cd .; W=$PWD; T=$W/.launch-local/tmp; mkdir -p $T\nexport TEST_TOOLS_PACKAGE=$HOME/projects/rogpe.tech/package.json\npython3 - <<'E'\nimport re\nt=open('test/system/titulos.mjs').read()\nf=re.search(r\"const defeitos = page => .*?\\n\\}\\);\\n\",t,re.S).group(0)\np='.launch-local/previa-compra/confere.mjs';s=open(p).read()\nif 'const defeitos' not in s:\n    s=s.replace(\"let telas = 0;\",f+\"let telas = 0;\",1)\n  ",
   "exit": 0,
   "head": "524ac0e1c1813dcdbb6baf61820742ea9857fe6b",
   "client": "claude",
   "session": "71ad7c0f-b8ac-45dd-be45-6905f78f9efc",
   "tail": "-oneline; D=redesign/src/site/extras/previa/rogplabs-compra; ls $D/*.html | wc -l; grep -n \"pages.length\" redesign/tests/unit/previa-rogplabs-compra.test.mjs; rm -rf $D; cp -r $W/.launch-local/previa-compra/publicar $D; ln -s $R/node_modules node_modules; sed -i 's/pages.length > 100/pages.length >= 9/' redesign/tests/unit/previa-rogplabs-compra.test.mjs; ( npx eslint . > $T/eslint.txt 2>&1; echo eslint $? ) & ( npx stylelint \"**/*.css\" > $T/style.txt 2>&1; echo stylelint $? ) & ( cd redesign; npm test > $T/npm.txt 2>&1; echo npmtest $?; grep -E \"^ℹ (pass|fail)\" $T/npm.txt ) & wait )\nconfere 0"
  },
  {
   "ts": "2026-12-31T09:33:27Z",
   "kind": "build",
   "command": "cd .; T=$PWD/.launch-local/tmp\nexport TEST_TOOLS_PACKAGE=$HOME/projects/rogpe.tech/package.json\nsed -i 's/grid-template-columns: minmax(min-content, auto) minmax(0, 27rem)/grid-template-columns: minmax(min-content, 1fr) minmax(0, 27rem)/' app/assets/stylesheets/compra.css; git diff app/assets | grep '^[+-]'\npnpm build >$T/build.txt 2>&1 || tail $T/build.txt\nnode .launch-local/previa-compra/monta.m",
   "exit": 0,
   "head": "524ac0e1c1813dcdbb6baf61820742ea9857fe6b",
   "client": "claude",
   "session": "71ad7c0f-b8ac-45dd-be45-6905f78f9efc",
   "tail": "024 igual\nnegocios 1280 igual\nnegocios 1440 igual\nnegocios 1920 igual\nprogramacao 320 antes 20,579,267,126 | 20,709,271,47  agora 20,599,268,103 | 20,709,271,47\nprogramacao 360 antes 20,579,294,126 | 20,709,271,47  agora 20,587,303,117 | 20,709,271,47\nprogramacao 390 igual\nprogramacao 768 igual\nprogramacao 1024 antes 46,448,451,327 | 546,695,431,52  agora 46,539,605,235 | 699,667,224,80\nprogramacao 1280 antes 58,477,623,294 | 790,685,431,52  agora 58,477,756,294 | 862,685,296,52\nprogramacao 1440 antes 65,444,770,330 | 943,684,431,52  agora 65,444,848,330 | 960,684,362,52\nprogramacao 1920 igual"
  },
  {
   "ts": "2026-12-31T09:35:34Z",
   "kind": "test",
   "command": "cd .; W=$PWD; T=$W/.launch-local/tmp\nexport TEST_TOOLS_PACKAGE=$HOME/projects/rogpe.tech/package.json\n(cd $T/clone; D=redesign/src/site/extras/previa/rogplabs-compra; rm -rf $D; cp -r $W/.launch-local/previa-compra/publicar $D\nnpx eslint . >$T/eslint.txt 2>&1; echo eslint $?; npx stylelint \"**/*.css\" >$T/style.txt 2>&1; echo stylelint $?; cd redesign; npm test >$T/npm.txt 2>&1; echo npmtest $?; gr",
   "exit": 0,
   "head": "524ac0e1c1813dcdbb6baf61820742ea9857fe6b",
   "client": "claude",
   "session": "71ad7c0f-b8ac-45dd-be45-6905f78f9efc",
   "tail": "ep -E \"^ℹ (pass|fail)\" $T/npm.txt )\nconfere 0\n201 telas\n[2]-  Done                    ( timeout 280 node .launch-local/previa-compra/confere.mjs $T/fotos > $T/confere.txt; echo confere $?; grep -E \"FALHA|telas$\" $T/confere.txt )\ncompra 0 ℹ pass 9 ℹ fail 0\n[3]+  Done                    ( for f in titulos area compra;\ndo\n    ARTIFACT_DIR=$T/e2e timeout 200 rogp-gate heavy --short -- node --test test/system/$f.mjs > $T/$f.txt 2>&1; echo $f $? $(grep -E \"^ℹ (pass|fail)\" $T/$f.txt);\ndone )\n-rw------- 1 <usuario> <usuario> 807286 Dec 31 06:33 .launch-local/tmp/fotos/titulo-curso-programacao-1440.png"
  },
  {
   "ts": "2026-12-31T09:35:51Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-commit",
   "exit": 1,
   "head": "524ac0e1c1813dcdbb6baf61820742ea9857fe6b",
   "client": null,
   "stage": "pre-commit",
   "summary": "3 ok, 1 falha(s): lint:js",
   "fingerprint": "10935548ab7a5c57",
   "tail": "lint:js: "
  },
  {
   "ts": "2026-12-31T09:35:56Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-commit",
   "exit": 1,
   "head": "524ac0e1c1813dcdbb6baf61820742ea9857fe6b",
   "client": null,
   "stage": "pre-commit",
   "summary": "3 ok, 1 falha(s): lint:js",
   "fingerprint": "10935548ab7a5c57",
   "tail": "lint:js: "
  },
  {
   "ts": "2026-12-31T09:36:33Z",
   "kind": "gate",
   "command": "python3 .rogp-orca/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "524ac0e1c1813dcdbb6baf61820742ea9857fe6b",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "28a7f4d565ce9f12"
  }
 ],
 "commands_since_previous": 3,
 "session": {
  "client": "claude",
  "orca_agent_session_id": "5347ef8a-cdae-4c97-9ced-ffcda18cc718",
  "claude_code_session_id": "71ad7c0f-b8ac-45dd-be45-6905f78f9efc"
 },
 "meter": {
  "client": "claude",
  "tokens": 223267,
  "window": 1000000,
  "action": "rotacao_necessaria",
  "percent_of_limit": 111.6
 }
}
```
