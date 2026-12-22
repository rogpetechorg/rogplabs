# Mapa do projeto rogpLabs

Onde está cada coisa. Caminhos relativos à raiz do repositório. Este mapa aponta para a documentação que o projeto já mantém e não a duplica.

## Produto, marca e decisões

| Assunto | Onde | Observação |
|---|---|---|
| Plano de produto, fases e modelo de conteúdo | `docs/rogplabs-product-plan.md` | Fonte das quatro perguntas, do radar e das fases 0 a 4 |
| Perfil da marca (público, oferta, voz, canais) | rogp-profiles, entidade `rogplabs`; revisão aprovada em `docs/profile-pointer.json` | Consulte com `resolve_project.py` e `profile.py inspect --id rogplabs --key <chave>` |
| Mockup aprovado antes das telas | `docs/mockup-rogplabs.html` | Home, projetos, contato e visão privada de métricas |
| Arquitetura e convenções de pastas | `docs/arquitetura.md` | Onde cada coisa entra no código |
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
| Servidor HTTP: rotas, controllers, modelos e serviços | `server/routes.mjs`, `server/app.mjs` (ver `docs/arquitetura.md`) |
| Regras de domínio (contato, eventos, produtos, pedidos, acessos, papéis) | `server/models/` |
| Entrega ao CRM e ao gateway com retentativa | `server/jobs/delivery.mjs`, `server/services/crm.mjs`, `server/services/gateway.mjs` |
| Adaptadores da newsletter (público, live e stage) | `server/services/newsletter.mjs` |
| Persistência em arquivo no volume `/app/data` | `server/lib/store.mjs` |
| Loja: Asaas, acesso por link, admin e CLI | `server/services/`, `server/controllers/`, `bin/labs.mjs`; regras em `docs/produtos.md` e `docs/operacao.md` |
| Script de mensuração no navegador | `public/analytics.js`, `public/measurement-contract.js` |
| Mapa de alvos e seções da mensuração | Gerado por `scripts/e2e.mjs` (`click-map.json` nos artefatos) |
| Consultas do dashboard Metabase | `db/metabase/*.sql` |
| Imagem de produção | `Dockerfile` |
| Modelo de issue de pedido de vídeo | `.github/ISSUE_TEMPLATE/video-request.yml` |

## Verificação

| Comando | Onde está definido |
|---|---|
| `python3 .rogp-orca/tools/verify.py` | Portão local obrigatório (testes, lint, tipos e segurança); hooks `pre-commit` e `pre-push`. Configuração em `.rogp-orca/gate.json`, manual em `.rogp-orca/procedures/LOCAL_GATE.md` |
| `pnpm test` | `package.json` → `test/contracts.test.mjs` e `test/sitemap.test.mjs` |
| `pnpm run check:all` | `package.json`: contratos, `astro check`, build e `scripts/verify-site.mjs` |
| `node scripts/e2e.mjs` | Jornada no Chromium, usada na matriz de aceite |
| `sh scripts/verify-release-newsletter.sh <sha> <env>` | Aceite da newsletter em stage no host de release |
| `sh scripts/promote-release.sh <sha>` | Promoção da imagem testada (produção; exige autorização) |
| `pnpm run deploy:production` | `scripts/deploy-dokploy.mjs`: inicia um build no Dokploy (produção; exige autorização) |
| `python3 .rogp-orca/tools/rogp_context.py setup --check` | Kit de contexto |

## Deploy sem GitHub Actions

O projeto não usa GitHub Actions (regra do Rodolfo de 20/12/2026, [GATE-001](../decisions/GATE-001-portao-local.md)). Nenhum workflow publica o site: a publicação automática por push está desativada no Dokploy, e build e deploy ficam fora do portão. A verificação roda na máquina de quem trabalha, e o deploy é um passo manual que exige autorização do Rodolfo.

| Etapa | Onde roda | Comando |
|---|---|---|
| Verificar a revisão | máquina local | `python3 .rogp-orca/tools/verify.py` (o `pre-push` repete o portão) |
| Conferir o build do site | máquina local | `pnpm run build && pnpm run check:site` (ou `pnpm run check:all`) |
| Publicar a revisão | GitHub | `git push origin main`, depois do merge revisado |
| Construir no Dokploy | Dokploy, a partir da `main` | `pnpm run deploy:production` (pede o build pela API; exige autorização) |
| Promover a imagem testada | host de implantação | `sh scripts/promote-release.sh <revisão>` (exige autorização) |

O equivalente local do build de produção é `docker build -t rogplabs-release:<revisão> .` no host de implantação, seguido da validação isolada descrita em `docs/medicao.md`. O passo a passo completo está no README, seção "Deploy no Dokploy".

## Estado e evidência

| O quê | Onde |
|---|---|
| Entrada do estado atual | `.rogp-orca/STATE.md` |
| Checkpoints das frentes, com bloco de evidência | `.rogp-orca/state/*.md` |
| Histórico do lançamento (10 a 16/12/2026) | `docs/historico/handoff-lancamento.md` |
| Gates de lançamento e evidência | `docs/historico/lancamento-2026-12.md` |
| Release, runtime, rollback e aceite da newsletter no host | `docs/medicao.md` |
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
