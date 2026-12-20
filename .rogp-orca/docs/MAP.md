# Mapa do projeto rogpLabs

Onde está cada coisa. Caminhos relativos à raiz do repositório. Este mapa aponta para a documentação que o projeto já mantém e não a duplica.

## Produto, marca e decisões

| Assunto | Onde | Observação |
|---|---|---|
| Plano de produto, fases e modelo de conteúdo | `docs/rogplabs-product-plan.md` | Fonte das quatro perguntas, do radar e das fases 0 a 4 |
| Perfil da marca (público, oferta, voz, canais) | rogp-profiles, entidade `rogplabs`; revisão aprovada em `docs/profile-pointer.json` | Consulte com `resolve_project.py` e `profile.py inspect --id rogplabs --key <chave>` |
| Mockup aprovado antes das telas | `docs/mockup-rogplabs.html` | Home, projetos, contato e visão privada de métricas |
| Índice de arquitetura anterior ao kit | `docs/architecture/INDEX.md` | Continua válido e aponta para as mesmas fontes |
| Método editorial e fluxo com o Studio | `docs/editorial/WORKFLOW.md` | O Studio é dono da fila de vídeos |
| Rascunho do piloto editorial | `docs/editorial/pilot-channel-link.md` | Aguarda revisão do Rodolfo |
| Decisões técnicas do projeto | `.rogp-orca/decisions/` | ADRs do motor de contexto (`CONTEXT-*`) e padrão de contrato web do perfil `web-service` |
| Glossário | `.rogp-orca/GLOSSARY.md` | Termos com definição, fonte e contraexemplo |

## Código

| Área | Onde |
|---|---|
| Páginas e rotas (`/`, `/radar`, `/radar/[slug]`, `/registro`, `/projetos`, `/clinica`, `/contato`, `/llms.txt`, `/sitemap.xml`) | `src/pages/` |
| Componentes, layout e estilos | `src/components/`, `src/layouts/BaseLayout.astro`, `src/styles/global.css` |
| Schemas das coleções | `src/content.config.ts` |
| Conteúdo publicado | `src/content/radar/`, `src/content/registro/`, `src/content/videos/` |
| Servidor HTTP, roteamento e arquivos estáticos | `server/server.mjs` |
| Regras de domínio (intake, eventos, payload do CRM) | `server/domain.mjs` |
| Entrega ao CRM e ao gateway com retentativa | `server/delivery.mjs` |
| Adaptadores da newsletter (público, live e stage) | `server/newsletter.mjs` |
| Persistência em arquivo no volume `/app/data` | `server/store.mjs` |
| Script de mensuração no navegador | `public/analytics.js`, `public/measurement-contract.js` |
| Mapa de alvos e seções da mensuração | `docs/measurement-map.json`, que deve ser atualizado quando as telas mudarem |
| Consultas do dashboard Metabase | `metabase/*.sql` |
| Imagem de produção | `Dockerfile`; `docker/nginx.conf` só como referência de rollback |
| Modelo de issue de pedido de vídeo | `.github/ISSUE_TEMPLATE/video-request.yml` |

## Verificação

| Comando | Onde está definido |
|---|---|
| `pnpm test` | `package.json` → `test/contracts.test.mjs` |
| `pnpm run check:all` | `package.json`: contratos, `astro check`, build e `scripts/verify-site.mjs` |
| `node scripts/e2e.mjs` | Jornada no Chromium, usada na matriz de aceite |
| `sh scripts/verify-release-newsletter.sh <sha> <env>` | Aceite da newsletter em stage no host de release |
| `sh scripts/promote-release.sh <sha>` | Promoção da imagem testada (produção; exige autorização) |
| `pnpm run deploy:production` | `scripts/deploy-dokploy.mjs`: inicia um build no Dokploy (produção; exige autorização) |
| `python3 .rogp-orca/tools/rogp_context.py setup --check` | Kit de contexto |

## Estado e evidência

| O quê | Onde |
|---|---|
| Entrada do estado atual | `.rogp-orca/STATE.md` |
| Checkpoints das frentes, com bloco de evidência | `.rogp-orca/state/*.md` |
| Histórico do lançamento (10 a 16/12/2026) | `state/HANDOFF.md` |
| Gates de lançamento e evidência | `docs/launch-acceptance.md` |
| Release, runtime, rollback e aceite da newsletter no host | `docs/measurement-release.md` |
| Briefs de entrega | `.rogp-orca/briefs/` (modelos `SITE_TEMPLATE.md`, `SOFTWARE_TEMPLATE.md`, `WEB_SERVICE_TEMPLATE.md`, `DELIVERY_TEMPLATE.md`) |

## Kit de contexto

| O quê | Onde |
|---|---|
| Manual do motor (busca, pack, meter, checkpoint, handoff, memória) | `.rogp-orca/procedures/CONTEXT_ENGINE.md` |
| Procedimentos de tarefa por perfil | `.rogp-orca/procedures/TASKS_SITE.md`, `TASKS_SOFTWARE.md`, `TASKS_WEB_SERVICE.md`, `LANDING_PAGE.md` |
| Tarefas específicas do rogpLabs | `.rogp-orca/procedures/TASKS_ROGPLABS.md` e `.rogp-orca/state/catalog/rogplabs.json` |
| Catálogo de tarefas | `.rogp-orca/state/contexts.json` e `.rogp-orca/state/catalog/*.json` |
| Ferramentas | `.rogp-orca/tools/` |
| Registro de MCP e hooks nos clientes | `.mcp.json`, `.claude/settings.json`, `.codex/`, `.gemini/settings.json`, `.agents/plugins/rogp-context/` |
| Índice derivado (fora do Git) | `git rev-parse --git-path rogp-context` |
