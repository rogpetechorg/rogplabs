# Instruções do projeto

Comece pelo [estado do kit](.rogp-orca/STATE.md), que aponta o checkpoint ativo, e pelo [contexto do projeto](.rogp-orca/docs/CONTEXT.md). O [mapa](.rogp-orca/docs/MAP.md) diz onde está cada fonte canônica: o [plano de produto](docs/rogplabs-product-plan.md), o [README](README.md), a [arquitetura](docs/arquitetura.md), a [operação](docs/operacao.md), os [produtos](docs/produtos.md) e o [relatório de mensuração e release](docs/medicao.md). Os termos do domínio estão no [glossário](.rogp-orca/GLOSSARY.md).

## Kit de contexto (versionado)

O kit do rogp-templates fica versionado em `.rogp-orca/`, com os perfis `site`, `software` e `web-service`. O índice de busca é derivado e fica fora do Git, em `git rev-parse --git-path rogp-context`. Depois de clonar ou trocar de máquina, rode `python3 .rogp-orca/tools/rogp_context.py setup --embeddings on`. Esse comando confere o registro de MCP e hooks nos clientes, instala os hooks do Git e os embeddings locais e indexa o projeto. Use `setup --check` para ver o que falta sem alterar nada.

Busque antes de abrir arquivos: `python3 .rogp-orca/tools/rogp_context.py search "pergunta"` devolve citações `arquivo:linha` do projeto e do perfil no hub. `python3 .rogp-orca/tools/rogp_context.py pack <tarefa> --goal "..."` monta o contexto de uma tarefa dentro do orçamento. `python3 .rogp-orca/tools/rogp_context.py tasks` lista as tarefas. As mesmas operações existem como ferramentas do servidor MCP `rogp-context`. Siga [o manual do motor de contexto](.rogp-orca/procedures/CONTEXT_ENGINE.md) para checkpoint, handoff, memória e consolidação, e [o procedimento de sessão](.rogp-orca/procedures/SESSION_BRIEF.md) para abrir ou passar uma frente.

Registre artefato, verificação e próxima ação num checkpoint em `.rogp-orca/state/` com `rogp_context.py checkpoint --id <frente>`. Decisões técnicas ficam no projeto (`.rogp-orca/decisions/`). Fatos reutilizáveis da marca ficam no rogp-profiles, com fonte.

## Perfil da marca

O projeto está vinculado à entidade `rogplabs` do hub. Para consultar, use o checkout configurado em `ROGP_PROFILE_HUB` e rode `python3 "$ROGP_PROFILE_HUB/resolve_project.py" --project "$PWD"` a partir do projeto. Abra só os registros pertinentes e fixe a revisão usada na entrega. A revisão aprovada para o site está em [docs/profile-pointer.json](docs/profile-pointer.json).

## Verificação

Verificação local obrigatória, sem GitHub Actions: antes de declarar qualquer trabalho pronto, rode `rogp-gate` (testes, lint, tipos e segurança, nesta ordem) e corrija o que falhar. Os hooks Git pre-commit e pre-push repetem o portão; não use `--no-verify`. Rode outras cargas pesadas (build, E2E, Lighthouse) com `rogp-gate heavy -- <comando>`, que espera a vez na máquina, ou com `rogp-gate heavy --long -- <comando>` se for um render ou outra carga muito longa. Se o comando `rogp-gate` não estiver no PATH, use o lançador `python3 .rogp-orca/tools/verify.py` com os mesmos argumentos: os dois chamam o motor único da máquina. Siga [o manual do portão local](.rogp-orca/procedures/LOCAL_GATE.md).

Para mudanças de software, aplique a [rubrica de arquitetura e segurança](.rogp-orca/procedures/SOFTWARE_REVIEW.md) antes de implementar e ao revisar. Registre a evidência de cada critério no checkpoint.

`pnpm test` roda os contratos do servidor. `pnpm run check:all` roda contratos, `astro check`, build e verificação do site. Deploy e promoção para produção dependem de autorização do Rodolfo e seguem [docs/operacao.md](docs/operacao.md#publicação).

## Branches

Gitflow: trabalhe em `feature/<tema>` a partir de `develop` e abra o PR para `develop`. Só o Rodolfo leva `develop` para `main`. Tabela em [CONTRIBUTING.md](CONTRIBUTING.md#branches-gitflow). Antes de criar arquivos, veja a convenção em [docs/arquitetura.md](docs/arquitetura.md#convenções).
