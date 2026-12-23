# Estado do projeto rogpLabs

Situação em 23/12/2026, levantada do histórico Git, do GitHub (`gh pr list`), de `docs/historico/lancamento-2026-12.md` e de `docs/historico/handoff-lancamento.md`. Checkpoint das frentes: [state/frentes-rogplabs.md](state/frentes-rogplabs.md), com o bloco de evidência gravado pelo motor. Confira o frescor com `python3 .rogp-orca/tools/rogp_context.py handoff check frentes-rogplabs`.

## Repositório

- Gitflow desde 22/12/2026: `main` (produção), `develop` (integração, roda em homologação) e `feature/*`. Ver `CONTRIBUTING.md`.
- PRs #9 (loja), #10 (fila e pré-venda) e a direção C, Bancada, em `develop`. `main` recebeu só o WhatsApp comercial (PR #21, `65d1e32`) e espera o PR #14 para a release.
- Estrutura por convenção inspirada no Rails em `app/`, `config/`, `lib/`, `bin/`. Ver `docs/arquitetura.md`.

## Frentes abertas

| Frente | Situação comprovada | Próxima condição | Fonte |
|---|---|---|---|
| Newsletter de produção (lista 6) | Candidato com confirmação isolada em `main` (PR #4). A credencial exclusiva foi validada só em leitura (GET). A confirmação real em stage foi relatada por Rodolfo no Mailpit | Aceite no host com `bin/release/verify-newsletter.sh` e prova de uma confirmação em produção após o gate de release | `docs/historico/lancamento-2026-12.md`, "Lista editorial live"; `docs/medicao.md` |
| Release da `main` atual | Último artefato promovido e documentado: `rogplabs-release:2d65950`. Não há registro de promoção de `78db36e` | Build, validação isolada e promoção com autorização do Rodolfo (tarefa `promover-release`) | `docs/medicao.md`, "Runtime e reversão" |
| Pré-venda dos cursos e fila do lançamento em Sandbox | Clínica retirada em 21/12. Três cursos a R$ 99,90 em pré-venda e fila com indicação em `develop` e em homologação | Início das três turmas confirmado para 11/01/2027 (e1097). Falta a chave nova do Asaas Sandbox e o aceite do Rodolfo no PR #14 até 25/12 | `docs/historico/lancamento-2026-12.md`, "Integrações do redesign" |
| Contato e gateway em staging | Intake local e contratos verdes. A validação no tenant Twenty de staging e o recibo do gateway não foram feitos | Acesso autorizado ao tenant de staging e ao destino do gateway | `docs/historico/lancamento-2026-12.md`, "Continuity item 3" |
| Piloto editorial e pacote T01 do Studio | Rascunho `docs/editorial/pilot-channel-link.md` aguarda revisão. O pacote T01 foi recusado por três evidências de autoria ausentes e revisão vencida | Revisão do Rodolfo; depois, verificação autorizada no Studio | `docs/historico/lancamento-2026-12.md`, "Studio manifests" |

## Lacunas

- Revisão em produção: só `/healthz` foi consultado nesta sessão (HTTP 200). Que revisão está no ar não foi verificado.
- A linha de base comercial (audiência, receita e custo) não foi demonstrada (hub `R4-ROGPLABS-GAPS`).
- O histórico anterior de handoff, de 10 a 16/12/2026, está em [`docs/historico/handoff-lancamento.md`](../docs/historico/handoff-lancamento.md). Ele é preservado como registro e não é o checkpoint ativo.
