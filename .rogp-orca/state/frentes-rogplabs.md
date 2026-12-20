# frentes-rogplabs

**Etapa e resultado** Kit de contexto 8f1291a versionado em .rogp-orca (commit a7bb923) com perfis site, software e web-service; GLOSSARY, CONTEXT, MAP, STATE e catálogo rogplabs preenchidos com fontes

**Artefato** branch rodolfopeixoto/context-kit, commit a7bb923

**Verificação** setup --check 0 pendências; index --require-vectors saída 0; catalog check 0 pendências; pnpm run check:all verde (13 contratos, astro check 0 erros, 17 páginas)

**Bloqueio** Frentes externas dependem de autorização do Rodolfo: promoção da main, prova da lista 6 em produção, conta Asaas Sandbox e revisão do piloto editorial (ver STATE.md)

**Próxima ação** Rodolfo revisa e faz merge do PR do kit; depois retomar a frente da newsletter de produção com a tarefa verificar-newsletter

**Contexto** 186294 tokens · registrar_e_rotacionar (claude)

**Perfil** rogplabs · r8 · contexto do projeto

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-20T16:32:02Z",
 "reason": "publish",
 "git": true,
 "branch": "rodolfopeixoto/context-kit",
 "head": "a7bb923b4c78b57fa2293f3d992a54e09cbb4199",
 "head_subject": "Versionar o kit de contexto do rogp-templates (8f1291a)",
 "dirty": [],
 "dirty_count": 0,
 "diffstat": "",
 "fingerprint": "6e340b9cffb37a98",
 "recent_commits": [
  "a7bb923 Versionar o kit de contexto do rogp-templates (8f1291a)",
  "78db36e Merge branch 'rodolfopeixoto/rogplabs-pro-upgrade' into rodolfopeixoto/consolidate-branches-to-main",
  "a8e5cfb Merge branch 'rodolfopeixoto/labs-listmonk-live' into rodolfopeixoto/consolidate-branches-to-main",
  "4332e32 Merge branch 'rodolfopeixoto/labs-integracoes' into rodolfopeixoto/consolidate-branches-to-main",
  "83aef6f Merge remote-tracking branch 'origin/launch/rogplabs-acceptance' into rodolfopeixoto/consolidate-branches-to-main"
 ],
 "commands": [
  {
   "ts": "2026-12-20T16:26:07Z",
   "kind": "test",
   "command": "node --version && pnpm --version; timeout 300 pnpm test 2>&1 | tail -15; curl -s -m 10 -o /dev/null -w \"%{http_code}\\n\" https://rogplabs.rogpe.tech/healthz",
   "exit": 0,
   "head": "78db36edc1e75a78b3b1b2d794c66740c6643af6",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "tail": "ds ambiguous upstream effects and rejects the production list in a staging origin (101.057374ms)\n✔ newsletter never replays an accepted receipt from another list or posts again (14.994149ms)\n✔ production newsletter sends one confirmation through its dedicated list and rejects an overbroad credential (197.893161ms)\n✔ production credentials travel to the internal Listmonk DNS only when explicitly bound (6.358429ms)\n✔ stage can prove the same scoped opt-in adapter on its own list (73.49529ms)\nℹ tests 13\nℹ suites 0\nℹ pass 13\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\nℹ duration_ms 1501.148341\n200"
  },
  {
   "ts": "2026-12-20T16:31:34Z",
   "kind": "build",
   "command": "uptime && timeout 500 pnpm run check:all > /tmp/claude-997/-srv-rogp-orca-orca-workspaces-rogpLabs-context-kit/b137f2e0-5f43-4132-940c-a36826adfcfb/scratchpad/checkall.log 2>&1; echo \"exit=$?\"; grep -E \"ℹ (pass|fail)|Result|errors|pages|✓|verified|OK|páginas\" /tmp/claude-997/-srv-rogp-orca-orca-workspaces-rogpLabs-context-kit/b137f2e0-5f43-4132-940c-a36826adfcfb/scratchpad/checkall.log | tail -12",
   "exit": 0,
   "head": "78db36edc1e75a78b3b1b2d794c66740c6643af6",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "tail": " 13:30:16 up 23 days,  1:53,  1 user,  load average: 26.77, 16.63, 11.37\nexit=0\n13:31:31 λ src/pages/llms.txt.ts\n13:31:31 ▶ src/pages/privacidade.astro\n13:31:31 ▶ src/pages/projetos.astro\n13:31:31 ▶ src/pages/radar/[slug].astro\n13:31:31 ▶ src/pages/radar/index.astro\n13:31:31 ▶ src/pages/registro/[slug].astro\n13:31:31 ▶ src/pages/registro/index.astro\n13:31:31 λ src/pages/robots.txt.ts\n13:31:31 λ src/pages/sitemap.xml.ts\n13:31:31 ▶ src/pages/termos.astro\n13:31:31 ✓ Completed in 312ms.\nVerificação concluída: 17 páginas HTML, rotas, links internos, SEO, sitemap e proxy."
  },
  {
   "ts": "2026-12-20T16:31:47Z",
   "kind": "build",
   "command": "git add -A && git commit -q -F - <<'EOF'\nVersionar o kit de contexto do rogp-templates (8f1291a)\n\nSubstitui o bootstrap local (pin catalog-v1) pelo kit completo em\n.rogp-orca/, rastreado, com os perfis site, software e web-service.\nRegistra MCP e hooks para Claude Code, Codex, Gemini CLI e Antigravity.\nPreenche glossário, contexto, mapa e estado com fontes do projeto e do\nperfil rogplabs r8, e acr",
   "exit": 0,
   "head": "78db36edc1e75a78b3b1b2d794c66740c6643af6",
   "client": "claude",
   "session": "b137f2e0-5f43-4132-940c-a36826adfcfb",
   "tail": "3539.contaboserver.net>) not allowed\n78db36e Merge branch 'rodolfopeixoto/rogplabs-pro-upgrade' into rodolfopeixoto/consolidate-branches-to-main\n{\n  \"checkpoint\": \".rogp-orca/state/frentes-rogplabs.md\",\n  \"auto\": \"auto-20261220T163146-publish\",\n  \"head\": \"78db36edc1e75a78b3b1b2d794c66740c6643af6\"\n}\n{\n  \"checkpoint\": \".rogp-orca/state/frentes-rogplabs.md\",\n  \"has_evidence\": true,\n  \"checkpoint_commit\": \"78db36edc1e75a78b3b1b2d794c66740c6643af6\",\n  \"head\": \"78db36edc1e75a78b3b1b2d794c66740c6643af6\",\n  \"created_at\": \"2026-12-20T16:31:46Z\",\n  \"age_hours\": 0.0,\n  \"status\": \"fresco\"\n}\nhandoff exit=0"
  }
 ],
 "commands_since_previous": 1,
 "session": {
  "orca_agent_session_id": "e83243e3-105c-4bf4-8d53-72987245cc90",
  "claude_code_session_id": "b137f2e0-5f43-4132-940c-a36826adfcfb"
 },
 "meter": {
  "client": "claude",
  "tokens": 186294,
  "window": 200000,
  "action": "registrar_e_rotacionar",
  "percent_of_limit": 93.1
 }
}
```
