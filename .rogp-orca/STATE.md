# Estado do projeto rogpLabs

Situação em 20/12/2026, levantada do histórico Git, do GitHub (`gh pr list`), de `docs/historico/lancamento-2026-12.md` e de `docs/historico/handoff-lancamento.md`. Checkpoint ativo: [state/frentes-rogplabs.md](state/frentes-rogplabs.md), com o bloco de evidência gravado pelo motor. Confira o frescor com `python3 .rogp-orca/tools/rogp_context.py handoff check frentes-rogplabs`.

## Repositório

- `main` e `origin/main` em `78db36e`: merge de consolidação de 17/12/2026 das branches `rogplabs-pro-upgrade`, `labs-listmonk-live`, `labs-integracoes` e `launch/rogplabs-acceptance`.
- PRs #1 a #4 estão fechados com merge. Não há PR aberto além do PR deste kit, nem outra branch no remoto.
- Último resultado verificado: `pnpm test` com 13 contratos aprovados em `78db36e` (20/12/2026, nesta branch).

## Frentes abertas

| Frente | Situação comprovada | Próxima condição | Fonte |
|---|---|---|---|
| Kit de contexto versionado | Kit `8f1291a` instalado com os perfis `site`, `software` e `web-service` na branch `rodolfopeixoto/context-kit` | Revisão e merge do PR pelo Rodolfo | este arquivo; checkpoint |
| Portão local sem GitHub Actions | Kit `3d2d30e` com `verify.py` aprovado (13 passos) e hooks `pre-commit`/`pre-push` na branch `rodolfopeixoto/gate-local`; Astro migrado para 7.5.2 | Revisão e merge do PR pelo Rodolfo; depois, promover uma release com a imagem node 22.24.0 | [state/portao-local.md](state/portao-local.md) |
| Newsletter de produção (lista 6) | Candidato com confirmação isolada em `main` (PR #4). A credencial exclusiva foi validada só em leitura (GET). A confirmação real em stage foi relatada por Rodolfo no Mailpit | Aceite no host com `scripts/verify-release-newsletter.sh` e prova de uma confirmação em produção após o gate de release | `docs/historico/lancamento-2026-12.md`, "Lista editorial live"; `docs/medicao.md` |
| Release da `main` atual | Último artefato promovido e documentado: `rogplabs-release:2d65950`. Não há registro de promoção de `78db36e` | Build, validação isolada e promoção com autorização do Rodolfo (tarefa `promover-release`) | `docs/medicao.md`, "Runtime e reversão" |
| Pré-venda dos cursos e fila do lançamento em Sandbox | Clínica retirada em 21/12. Três cursos a R$ 99,90 em pré-venda e fila com indicação no código (branch `rodolfopeixoto/fila-lancamento`) | Chave Asaas Sandbox do rogpLabs, conta Listmonk de stage e datas de início dos cursos | `docs/historico/lancamento-2026-12.md`, "Integrações do redesign" |
| Contato e gateway em staging | Intake local e contratos verdes. A validação no tenant Twenty de staging e o recibo do gateway não foram feitos | Acesso autorizado ao tenant de staging e ao destino do gateway | `docs/historico/lancamento-2026-12.md`, "Continuity item 3" |
| Piloto editorial e pacote T01 do Studio | Rascunho `docs/editorial/pilot-channel-link.md` aguarda revisão. O pacote T01 foi recusado por três evidências de autoria ausentes e revisão vencida | Revisão do Rodolfo; depois, verificação autorizada no Studio | `docs/historico/lancamento-2026-12.md`, "Studio manifests" |

## Lacunas

- Revisão em produção: só `/healthz` foi consultado nesta sessão (HTTP 200). Que revisão está no ar não foi verificado.
- A linha de base comercial (audiência, receita e custo) não foi demonstrada (hub `R4-ROGPLABS-GAPS`).
- O histórico anterior de handoff, de 10 a 16/12/2026, está em [`docs/historico/handoff-lancamento.md`](../docs/historico/handoff-lancamento.md). Ele é preservado como registro e não é o checkpoint ativo.
