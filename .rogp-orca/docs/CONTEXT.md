# Contexto do projeto rogpLabs

Fontes deste resumo: [plano de produto](../../docs/rogplabs-product-plan.md), [README](../../README.md), [matriz de aceite](../../docs/historico/lancamento-2026-12.md), [relatório de mensuração e release](../../docs/medicao.md) e o perfil `rogplabs` r8 no rogp-profiles (commit `214f2a1`). Cada linha cita a fonte. O que não tem evidência aparece em **Lacunas**.

## Objetivo

O rogpLabs é o laboratório público da ROGPE. O site é uma publicação viva que responde a quatro perguntas: o que estamos testando agora, o que recomendamos adotar, testar, acompanhar ou evitar, o que mudou desde a última atualização e como uma pessoa participa ou sugere o próximo conteúdo (plano de produto, "Decisão central"). O radar é o índice dessas decisões. Vídeos, registros e pedidos são as evidências.

O propósito aceito da marca é ser um laboratório de tecnologia para aprender com livros e vídeos, testar programação e IA no dia a dia, compartilhar experiências reais e ajudar pessoas a aplicar esse conhecimento em carreira, trabalho e empreendedorismo (hub `ROGPLABS-20261207-Q01` e `LABS-PURPOSE-PB`, aceitos).

## Público

Iniciantes, desenvolvedores júnior e pleno e empreendedores digitais técnicos. Assuntos avançados são explicados em linguagem acessível, e seniores e líderes podem acompanhar (hub `ROGPLABS-20261207-Q02`, aceito; `ROGPLABS-SYSTEM-20261211-ACTORS`, aceito).

## Escopo deste repositório

| Dentro | Fonte |
|---|---|
| Site Astro estático com coleções `radar`, `registro` e `videos`, validadas no build | README, "Estrutura" e "Publicar conteúdo"; `app/views/content.config.ts` |
| Servidor Node 22 sem dependências de runtime: serve o build, recebe contato e eventos e faz proxy restrito da newsletter | `docs/medicao.md`, "Arquitetura"; `docs/arquitetura.md` |
| Contato privado encaminhado ao Twenty com tenant `rogpe`, marca `rogpLabs`, sistema `rogplabs.rogpe.tech` e pipeline `sales` fixados no servidor | README, "CRM e mensuração"; `test/integration/forms.test.mjs` |
| Telemetria só após consentimento, assinada para o gateway com origem `urn:rogpe:rogplabs:production` | README, "CRM e mensuração" |
| Newsletter com duplo opt-in no Listmonk, lista 6 **rogpLabs — Caderno de protótipos** | README, "Newsletter" |
| Consultas SQL do dashboard privado do Metabase | `db/metabase/` |
| Lançamento: abertura, fila e pré-venda | `config/lancamento.json`; `app/services/waitlist.mjs`; `db/seeds/produtos.json` |

| Fora | Fonte |
|---|---|
| O site e o repositório rogpe.tech | `docs/medicao.md`, "Escopo confirmado" |
| A fila de produção de vídeos, os manifestos e a publicação no YouTube, que pertencem ao rogp-studio | `docs/editorial/WORKFLOW.md` |
| Os serviços Listmonk, Twenty e gateway compartilhados com outras marcas. O projeto só os consome | `docs/medicao.md`, "Handoff" |
| Checkout e pagamento: a integração Asaas da Clínica ainda não existe | `docs/historico/lancamento-2026-12.md`, "Integrações do redesign" |
| Banco de dados ou framework adicional | `docs/medicao.md`, "Arquitetura"; plano de produto, "Modelo de conteúdo" |

## Responsáveis

- Rodolfo Peixoto é o dono, o rosto inicial da marca e quem aprova release, publicação e mudanças de oferta (hub `ROGPLABS-20261207-Q03`; `docs/historico/handoff-lancamento.md`).
- A marca pode incorporar outros colaboradores quando existirem (hub `ROGPLABS-20261207-Q03`). Nenhum está registrado.
- Agentes trabalham em `feature/*` com PR para `develop`. O merge em `main` é do Rodolfo (`CONTRIBUTING.md`).

## Fontes canônicas

| Assunto | Fonte canônica |
|---|---|
| Produto e fases | `docs/rogplabs-product-plan.md` |
| Execução local, deploy e variáveis de ambiente | `README.md` |
| Estado de cada gate de lançamento | `docs/historico/lancamento-2026-12.md` |
| Arquitetura do runtime, evidência de release e rollback | `docs/medicao.md` |
| Alvos de mensuração por tela | `docs/measurement-map.json` |
| Método editorial | `docs/editorial/WORKFLOW.md` |
| Marca, oferta, público e voz | rogp-profiles, entidade `rogplabs`, na revisão de `docs/profile-pointer.json` |
| Conteúdo publicado | `app/content/` |
| Comportamento do servidor | `test/integration/forms.test.mjs` |

## Comandos de verificação

| Comando | O que prova | Requisito |
|---|---|---|
| `pnpm test` | Contratos do servidor e das convenções da arquitetura: isolamento de marca, consentimento, idempotência, assinatura, persistência e isolamento da newsletter | Node 22 ou superior |
| `pnpm run check` | Tipos e schemas do Astro | dependências instaladas |
| `pnpm run check:all` | Contratos, `astro check`, build e `test/system/site.mjs` (rotas, links, SEO, sitemap, contratos das APIs) | build local |
| `node test/system/journey.mjs` | Jornada no Chromium: larguras, consentimento, formulários, filtros e acessibilidade | navegador; `docs/historico/lancamento-2026-12.md` |
| `sh bin/release/verify-newsletter.sh <sha> <env>` | Aceite da newsletter em stage, com a imagem já construída | host de release e Docker; `docs/medicao.md` |
| `python3 .rogp-orca/tools/rogp_context.py setup --check` | Kit de contexto, clientes, hooks e embeddings | Python 3.10 ou superior |

## Critérios de aceite

- Mudança de código: `pnpm run check:all` passa. Se tocar o servidor, um contrato cobre o comportamento novo (CONTRIBUTING.md; README, "Rodar localmente").
- Conteúdo: fontes e datas verificáveis. Rascunhos usam `draft: true` e não aparecem no site nem no sitemap (CONTRIBUTING.md; README, "Publicar conteúdo").
- Nenhum contador inventado: só aparece como "ao vivo" o que vier do conteúdo (plano de produto, "Modelo de conteúdo").
- Mensuração: nada de valores digitados, consulta da URL, IP ou texto de elementos nos eventos. Inscrição recebida não prova confirmação, e lead entregue não prova venda (README, "CRM e mensuração").
- Release: só se promove uma imagem testada por revisão, com `bin/release/promote.sh`. Nunca se promove só porque o build terminou (README, "Deploy no Dokploy").
- Newsletter: nunca apontar o formulário para a lista de outra finalidade. Stage recusa os UUIDs de produção (README, "Newsletter"; `docs/medicao.md`).

## Lacunas

- Linha de base comercial: identidade dos canais, audiência, receita, custo de produção, programa de cursos e relação contratual com o rogpe.tech não foram demonstrados (hub `R4-ROGPLABS-GAPS`, rascunho).
- Se a revisão `78db36e` da `main` está em produção não foi verificado nesta sessão. Só `/healthz` foi consultado (HTTP 200 em 20/12/2026). O último artefato promovido e documentado é `rogplabs-release:2d65950` (`docs/medicao.md`).
- A confirmação real da newsletter de produção pela lista 6 não tem prova registrada (`docs/historico/lancamento-2026-12.md`, "Lista editorial live").
- O repositório não tem workflow de CI: `.github/` só traz o modelo de issue. Além disso, o GitHub Actions da conta está parado por cobrança. A evidência de um PR é a execução local registrada nele.
