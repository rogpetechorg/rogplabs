# frentes-rogplabs

**Etapa e resultado** Kit de contexto atualizado de 8f1291a para 37c8973 com .consumer-kit.json versionado; checkpoint regravado sem caminhos do host

**Artefato** branch rodolfopeixoto/context-kit-upgrade

**Verificação** setup --check 0 pendências; index --require-vectors saída 0; setup_project --upgrade-from 8f1291a --check 0 pendências

**Bloqueio** Frentes externas dependem de autorização do Rodolfo: promoção da main, prova da lista 6 em produção, conta Asaas Sandbox e revisão do piloto editorial (ver STATE.md)

**Próxima ação** Rodolfo revisa e faz merge do PR do upgrade; depois retomar a frente da newsletter de produção com a tarefa verificar-newsletter

**Contexto** 214706 tokens · rotacao_necessaria (claude)

**Perfil** rogplabs · r8 · contexto do projeto

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-20T17:20:41Z",
 "reason": "publish",
 "git": true,
 "branch": "rodolfopeixoto/context-kit-upgrade",
 "head": "264d7eb4634909b2fb707c1b465fe33d88e079cf",
 "head_subject": "Trocar caminho de lock do host por referência ao relatório de release",
 "upstream": {
  "ref": "origin/main",
  "ahead": 2,
  "behind": 0
 },
 "dirty": [
  " M .agents/plugins/rogp-context/hooks.json",
  " M .agents/plugins/rogp-context/mcp_config.json",
  " M .claude/settings.json",
  " M .codex/config.toml",
  " M .codex/hooks.json",
  " M .gemini/settings.json",
  " M .mcp.json"
 ],
 "dirty_count": 7,
 "diffstat": "7 files changed, 29 insertions(+), 29 deletions(-)",
 "fingerprint": "b427fdbb779e1450",
 "recent_commits": [
  "264d7eb Trocar caminho de lock do host por referência ao relatório de release",
  "7b44a37 Atualizar o kit de contexto para 37c8973 e versionar o manifesto",
  "d53fc9e Merge pull request #5 from rogpetechorg/rodolfopeixoto/context-kit",
  "26652a2 Versionar arquivos do kit ocultos pelo exclude local",
  "9ed916f Registrar checkpoint das frentes abertas do rogpLabs"
 ],
 "commands": [
  {
   "ts": "2026-12-20T16:32:27Z",
   "kind": "build",
   "command": "cd $HOME/projects/rogp-templates && python3 setup_project.py . --profile site software web-service --check-ref HEAD | head -5; cd .; git ls-files .rogp-orca/briefs; cat $HOME/projects/rogp-templates/.gitignore 2>/dev/null; git check-ignore -v .rogp-orca/briefs/SOFTWARE_TEMPLATE.md",
   "exit": 0,
   "head": "9ed916f13bee45817ab8032b96190818635af524",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "tail": "HEAD 9ed916f13bee45817ab8032b96190818635af524 · 20 pendência(s) de estrutura\nAusente: .rogp-orca/GLOSSARY.md\nAusente: .rogp-orca/STATE.md\nAusente: .rogp-orca/briefs/DELIVERY_TEMPLATE.md\nAusente: .rogp-orca/decisions/ADR_TEMPLATE.md\n.rogp-orca/briefs/WEB_SERVICE_TEMPLATE.md\n$HOME/projects/rogpLabs/.git/info/exclude:17:/.rogp-orca/briefs/SOFTWARE_TEMPLATE.md\t.rogp-orca/briefs/SOFTWARE_TEMPLATE.md"
  },
  {
   "ts": "2026-12-20T16:32:37Z",
   "kind": "build",
   "command": "git add -f $(git ls-files -o -i --exclude-standard -- .rogp-orca) && git -c user.name=Claude -c user.email=[removido] commit -q -m \"Versionar arquivos do kit ocultos pelo exclude local\n\nO .git/info/exclude compartilhado, da instalação local anterior, escondia\n20 arquivos do kit do git add. Sem eles um clone limpo fica incompleto.\n\nCo-Authored-By: Claude Opus 5.5 <[removido]>\"",
   "exit": 0,
   "head": "26652a200d84b172a319a2d37d2745d57b4ac58d",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "tail": "HEAD 26652a200d84b172a319a2d37d2745d57b4ac58d · 0 pendência(s) de estrutura\nGLOSSARY.md\nSTATE.md\nUNIFICACAO.md\nbriefs\ncontext-kit.json\ndecisions\ndocs\ninstall-context.py\nknowledge\nprocedures\nstate\ntools"
  },
  {
   "ts": "2026-12-20T16:34:19Z",
   "kind": "build",
   "command": "cat > <tmp> <<'EOF'\n## Resumo\n\nTroca o bootstrap local (`install-context.py` com pin `catalog-v1` `4abc5f1`, não rastreado) pelo kit de contexto do rogp-templates na revisão `8f1291a` (PR #14 de lá). O kit fica **versionado** em `.rogp-orca/` e vale para qualquer máquina e qualquer a",
   "exit": 0,
   "head": "26652a200d84b172a319a2d37d2745d57b4ac58d",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "tail": "https://github.com/rogpetechorg/rogplabs/pull/5"
  },
  {
   "ts": "2026-12-20T16:34:58Z",
   "kind": "build",
   "command": "orca orchestration send --from orca_session_id:e83243e3-105c-4bf4-8d53-72987245cc90 --type worker_done --subject \"rogpLabs: kit de contexto 8f1291a versionado, PR #5 pronto\" --body \"Abri o PR https://github.com/rogpetechorg/rogplabs/pull/5 (branch rodolfopeixoto/context-kit, MERGEABLE/CLEAN, sem checks porque o repo não tem workflow). Troquei o bootstrap local catalog-v1 pelo kit completo e rastre",
   "exit": 0,
   "head": "26652a200d84b172a319a2d37d2745d57b4ac58d",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "tail": "messageId=msg_9d9a574618e4 lifecycle=completed autoReleaseAt=2026-12-20T16:36:57Z\nNext: Recorded. End your turn."
  },
  {
   "ts": "2026-12-20T17:18:43Z",
   "kind": "build",
   "command": "cd $HOME/projects/rogp-templates && git tag --contains 8f1291a 2>/dev/null | head -3; git rev-parse --verify -q refs/tags/8f1291a; python3 setup_project.py . --profile site software web-service --upgrade-from 8f1291a --check 2>&1 | tail -30",
   "exit": 0,
   "head": "d53fc9eb7b576badcd72091932195fbeecd41b8e",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "tail": " .git/info/exclude (linha 28: /.rogp-orca/state/contexts.json): .rogp-orca/state/contexts.json\nOculto do git add por .git/info/exclude (linha 31: /.rogp-orca/tools/landing_page.py): .rogp-orca/tools/landing_page.py\nOculto do git add por .git/info/exclude (linha 32: /.rogp-orca/tools/session.py): .rogp-orca/tools/session.py\nOculto do git add por .git/info/exclude (linha 33: /.rogp-orca/tools/task_context.py): .rogp-orca/tools/task_context.py\nOculto do git add por .git/info/exclude (linha 34: /.rogp-orca/tools/watch_context.py): .rogp-orca/tools/watch_context.py\nSetup 1.0.0-dev · 37 pendência(s)"
  },
  {
   "ts": "2026-12-20T17:19:02Z",
   "kind": "build",
   "command": "K=$HOME/projects/rogp-templates; sed 's#python3 tools/#python3 .rogp-orca/tools/#g' $K/base/procedures/CONTEXT_ENGINE.md > .rogp-orca/procedures/CONTEXT_ENGINE.md && python3 $K/setup_project.py $PWD --profile site software web-service --upgrade-from 8f1291a --check 2>&1 | tail -3; git status --short | head -40",
   "exit": null,
   "head": "d53fc9eb7b576badcd72091932195fbeecd41b8e",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "exit_reported": 0,
   "tail": "gp-orca/tools/context_engine/clients.py\n M .rogp-orca/tools/context_engine/evidence.py\n M .rogp-orca/tools/context_engine/hooks.py\n M .rogp-orca/tools/context_engine/hub.py\n M .rogp-orca/tools/context_engine/mcp.py\n M .rogp-orca/tools/context_engine/memory.py\n M .rogp-orca/tools/context_engine/meter.py\n M .rogp-orca/tools/context_engine/paths.py\n M .rogp-orca/tools/context_engine/setup.py\n M .rogp-orca/tools/context_engine/store.py\n M .rogp-orca/tools/context_engine/transcripts.py\n M .rogp-orca/tools/task_context.py\n?? .rogp-orca/.consumer-kit.json\n?? .rogp-orca/tools/context_engine/privacy.py"
  },
  {
   "ts": "2026-12-20T17:19:41Z",
   "kind": "build",
   "command": "K=$HOME/projects/rogp-templates; python3 $K/setup_project.py $PWD --profile site software web-service --upgrade-from 8f1291a --embeddings on 2>&1 | tail -3; python3 $K/setup_project.py $PWD --profile site software web-service --upgrade-from 8f1291a --check 2>&1 | tail -2; grep -c CONTEXT_ENGINE .rogp-orca/.consumer-kit.json",
   "exit": null,
   "head": "d53fc9eb7b576badcd72091932195fbeecd41b8e",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "exit_reported": 0,
   "tail": "Índice: 586 trechos (96 vetores novos) em 7.65 s\nContexto 1.0.0 · 0 pendência(s)\nSetup 1.0.0-dev · 0 pendência(s)\nContexto 1.0.0 · 0 pendência(s)\nSetup 1.0.0-dev · 0 pendência(s)\n1"
  },
  {
   "ts": "2026-12-20T17:20:25Z",
   "kind": "build",
   "command": "git add -A .rogp-orca && git -c user.name=Claude -c user.email=[removido] commit -q -m \"Atualizar o kit de contexto para 37c8973 e versionar o manifesto\n\nCo-Authored-By: Claude Opus 5.5 <[removido]>\" && T=.rogp-orca/tools/rogp_context.py && python3 $T checkpoint --id frentes-rogplabs \\\n --step \"Kit de contexto atualizado de 8f1291a para 37c8973 com .consumer-kit.json versionado; checkpoint regrava",
   "exit": 0,
   "head": "7b44a376eae2045ac207fa0e2ccb9718e0da56d1",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "tail": "vy.lock sh scripts/promote-release.sh <sha>`.\n.rogp-orca/state/frentes-rogplabs.md:53:   \"command\": \"uptime && timeout 500 pnpm run check:all > <tmp> 2>&1; echo \\\"exit=$?\\\"; grep -E \\\"ℹ (pass|fail)|Result|errors|pages|✓|verified|OK|páginas\\\" <tmp> | tail -12\",\n---tools:\n.rogp-orca/tools/context_engine/meter.py\n.rogp-orca/tools/context_engine/privacy.py"
  }
 ],
 "commands_since_previous": 1,
 "session": {
  "orca_agent_session_id": "e83243e3-105c-4bf4-8d53-72987245cc90",
  "claude_code_session_id": "b137f2e0-5f43-4132-940c-a36826adfcfb"
 },
 "meter": {
  "client": "claude",
  "tokens": 214706,
  "window": 1000000,
  "action": "rotacao_necessaria",
  "percent_of_limit": 107.4
 }
}
```
