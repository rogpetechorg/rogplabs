# Estado do projeto rogpLabs

Situação em 25/12/2026, conferida no Git, no GitHub, no Dokploy e no site em produção. Frente ativa: [state/pay-em-homologacao.md](state/pay-em-homologacao.md). Registro da publicação e volta: [docs/operacao.md](../docs/operacao.md). Panorama das outras frentes, de 23/12: [state/frentes-rogplabs.md](state/frentes-rogplabs.md).

## Repositório

- Gitflow desde 22/12/2026: `main` (produção), `develop` (integração, roda em homologação) e `feature/*`. Ver `CONTRIBUTING.md`.
- Produção (`https://rogplabs.rogpe.tech`) roda a `main` em `0b4720e`: direção C, Bancada, com loja, fila e três cursos (PR #14, autorizado por Rodolfo em e1407, e correção dos botões no PR #28). Homologação roda `develop`.
- A compra está fechada em produção: sem Asaas de produção nem ROGP Pay ligado, a página do curso mostra o preço e leva à lista da pré-venda.
- Estrutura por convenção inspirada no Rails em `app/`, `config/`, `lib/`, `bin/`. Ver `docs/arquitetura.md`.

## Frentes abertas

| Frente | Situação comprovada | Próxima condição | Fonte |
|---|---|---|---|
| Newsletter de produção (lista 6) | Candidato com confirmação isolada em `main` (PR #4). A credencial exclusiva foi validada só em leitura (GET). A confirmação real em stage foi relatada por Rodolfo no Mailpit | Aceite no host com `bin/release/verify-newsletter.sh` e prova de uma confirmação em produção após o gate de release | `docs/historico/lancamento-2026-12.md`, "Lista editorial live"; `docs/medicao.md` |
| Layout novo e convites | Três prévias em roxo, claro e escuro, prontas. Sem decisão registrada | Rodolfo escolhe A, B ou C e confirma os casos do curso de negócios, 100 lugares, três convites e o ganho dos primeiros | `docs/roadmap-convites.md` |
| Divulgação do lançamento | Site no ar. Nada anunciado. Cadastro completo na lista de produção ainda não testado | Primeiro cadastro real e aprovação do visual por Rodolfo | `docs/operacao.md`, "Publicação de 24/12/2026" |
| Cobrança dos três cursos | Integração com o ROGP Pay em produção, desligada. Aceite Pix e cartão aprovado no simulador em homologação | Conferência da entrega dos eventos pelo Pay, liberação da marca em produção, autorização do Rodolfo por método e revisão jurídica | `docs/operacao.md`, "Publicação de 25/12/2026" |
| Contato e gateway em staging | Intake local e contratos verdes. A validação no tenant Twenty de staging e o recibo do gateway não foram feitos | Acesso autorizado ao tenant de staging e ao destino do gateway | `docs/historico/lancamento-2026-12.md`, "Continuity item 3" |
| Piloto editorial e pacote T01 do Studio | Rascunho `docs/editorial/pilot-channel-link.md` aguarda revisão. O pacote T01 foi recusado por três evidências de autoria ausentes e revisão vencida | Revisão do Rodolfo; depois, verificação autorizada no Studio | `docs/historico/lancamento-2026-12.md`, "Studio manifests" |

## Lacunas

- Restauração do backup central dos dados do rogpLabs não testada.
- A linha de base comercial (audiência, receita e custo) não foi demonstrada (hub `R4-ROGPLABS-GAPS`).
- O histórico anterior de handoff, de 10 a 16/12/2026, está em [`docs/historico/handoff-lancamento.md`](../docs/historico/handoff-lancamento.md). Ele é preservado como registro e não é o checkpoint ativo.
