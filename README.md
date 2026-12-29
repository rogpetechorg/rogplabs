# rogpLabs

Comece pela [arquitetura](docs/arquitetura.md) e pelo [plano de produto](docs/rogplabs-product-plan.md). Operação e variáveis em [docs/operacao.md](docs/operacao.md); cadastro de produtos em [docs/produtos.md](docs/produtos.md).

Laboratório público da ROGPE: testa tecnologias, registra decisões no radar e vende os recursos (aulas, cursos, kits de prompts, skills e arquiteturas) que saem desses experimentos.

## Rodar

Node.js 22.23.4+ (mínimo do Astro 7) e pnpm 11. Antes de entregar, rode o portão local: `rogp-gate`, ou `python3 .rogp-orca/tools/verify.py` se o comando não estiver no PATH.

```bash
pnpm install --frozen-lockfile
pnpm dev                 # Astro em modo desenvolvimento (loja usa db/seeds/produtos.json)
pnpm build && pnpm start # servidor real em http://localhost:8080 (DATA_DIR=./data)
pnpm run check:all       # testes, tipos, build e verificação do site
pnpm run test:e2e        # jornada no navegador: menu, radar, compra e área do cliente (exige o build e o Playwright)
```

## Onde fica cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `app/` | A aplicação: `controllers/`, `models/`, `services/`, `jobs/`, `mailers/`, `views/` (site Astro), `helpers/`, `javascript/`, `assets/`, `content/` (Markdown) |
| `config/` | Montagem, variáveis de ambiente, rotas da API e dados do lançamento |
| `lib/` | Infraestrutura (`http/`, armazenamento, outbox) e `tasks/`, os comandos `pnpm labs` |
| `bin/` | `server.mjs`, `labs.mjs` e `release/` |
| `db/` | `seeds/produtos.json` (catálogo inicial) e `metabase/` (consultas dos painéis) |
| `test/` | `integration/`, `helpers/`, `lib/` e `system/` (build e navegador) |
| `docs/` | Arquitetura, operação, produtos, decisões, editorial e histórico |

Detalhes e convenções em [docs/arquitetura.md](docs/arquitetura.md).

## Cadastrar produtos

```bash
export LABS_URL=https://rogplabs.rogpe.tech LABS_TOKEN=<chave>
pnpm labs produtos importar catalogo.json --simular
pnpm labs produtos importar catalogo.json
pnpm labs arquivos enviar kit-prompts-operacionais ./kit.zip
pnpm labs produtos publicar kit-prompts-operacionais
```

Ou pela tela `/admin/`. Formato, papéis e regras em [docs/produtos.md](docs/produtos.md).

## Conteúdo editorial

Radar, registro e vídeos são Content Collections do Astro em `app/content/`, validadas no build. Registros com `draft: true` não aparecem no site nem no sitemap. Fluxo editorial em [docs/editorial/WORKFLOW.md](docs/editorial/WORKFLOW.md).

## Comunidade

Discussões no [GitHub Discussions](https://github.com/rogpetechorg/rogplabs/discussions). Pedidos de teste chegam pelo formulário da home e aparecem em `/admin/`, na aba Pedidos de teste.
