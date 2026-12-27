# layout-novo-20261227

**Etapa e resultado** Layout roxo com duas homes, Como funciona e correções do site no ar escritos na worktree, sem commit

**Artefato** docs/decisoes/2026-12-27-duas-versoes-da-home.md

**Verificação** check 0 erros; pnpm test 63/63; build e check:site ok; e2e 12/12; lint JS ok; contraste AA sem falha; LCP até 1,74 s e CLS até 0,03 em rede limitada. Portão completo não rodou

**Bloqueio** nenhum registrado

**Próxima ação** Revisar, unir com medir-versoes (conflito em admin/index.astro, privacidade.astro e package.json) e rodar rogp-gate

**Contexto** medição indisponível

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-27T03:28:17Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/layout-novo",
 "head": "fddd0ab318855a8629172a071f89ef033e2415bb",
 "head_subject": "Merge pull request #34 from rogpetechorg/feature/registro-pay-25-12",
 "upstream": {
  "ref": "origin/develop",
  "ahead": 0,
  "behind": 0
 },
 "dirty": [
  " M DESIGN.md",
  " M app/assets/stylesheets/global.css",
  " M app/assets/stylesheets/home.css",
  " M app/assets/stylesheets/recursos.css",
  " M app/content/registro/agentes-sabem-parar.md",
  " M app/content/registro/interfaces-explicaveis-entram-no-radar.md",
  " M app/helpers/captures.ts",
  " M app/helpers/catalog.ts",
  " M app/javascript/filters.ts",
  " M app/views/components/ContactForm.astro",
  " M app/views/components/CourseTabs.astro",
  " M app/views/components/NewsletterForm.astro",
  " M app/views/components/RadarCard.astro",
  " M app/views/components/SiteFooter.astro",
  " M app/views/components/SiteHeader.astro",
  " M app/views/components/WaitlistForm.astro",
  " M app/views/layouts/BaseLayout.astro",
  " M app/views/pages/404.astro",
  " M app/views/pages/acesso/index.astro",
  " M app/views/pages/admin/index.astro",
  " M app/views/pages/contato.astro",
  " M app/views/pages/index.astro",
  " M app/views/pages/llms.txt.ts",
  " M app/views/pages/privacidade.astro",
  " M app/views/pages/projetos.astro",
  " M app/views/pages/radar/[slug].astro",
  " M app/views/pages/radar/index.astro",
  " M app/views/pages/recursos/[id].astro",
  " M app/views/pages/recursos/index.astro",
  " M app/views/pages/registro/[slug].astro",
  " M app/views/pages/registro/index.astro",
  " M app/views/pages/sitemap.xml.ts",
  " M app/views/pages/termos.astro",
  " M docs/roadmap-convites.md",
  " M package.json",
  " M pnpm-lock.yaml",
  " M public/capturas/checkpoint.webp",
  " M public/capturas/decisao.webp",
  " M public/capturas/permissoes.webp",
  " M public/capturas/portao-local.webp"
 ],
 "dirty_count": 84,
 "diffstat": "52 files changed, 954 insertions(+), 2606 deletions(-)",
 "fingerprint": "e0cba16a7461c2dc",
 "recent_commits": [
  "fddd0ab Merge pull request #34 from rogpetechorg/feature/registro-pay-25-12",
  "267319b Registrar a publicação de 25/12 e o aceite do ROGP Pay em homologação",
  "c4ad854 Merge pull request #32 from rogpetechorg/feature/rogp-pay",
  "3c93ed8 Integrar a compra ao ROGP Pay e abrir a loja pela conta conferida",
  "ef5e435 Merge pull request #31 from rogpetechorg/feature/kit-contexto-v1.0.0"
 ],
 "commands": [],
 "commands_since_previous": null,
 "session": {
  "orca_agent_session_id": "d882ad21-2f7c-41e8-a38c-b5c13977fb90",
  "claude_code_session_id": "a99d26a9-556a-4e91-a5d3-3443e86b9eda"
 },
 "meter": {
  "client": "claude",
  "tokens": null,
  "window": null,
  "action": "sem_medicao",
  "percent_of_limit": null
 }
}
```
