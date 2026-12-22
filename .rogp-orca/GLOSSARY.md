# Glossário do rogpLabs

Termos que mudam decisões neste projeto. Cada termo tem a definição, a fonte e, quando a distinção importa, um contraexemplo.

## Radar

Índice das decisões do laboratório sobre tecnologias. Cada item tem uma **recomendação** entre `Adotar`, `Testar`, `Acompanhar` e `Evitar por enquanto`, além de critério, evidências, histórico, data de revisão e pergunta à comunidade. A lista filtrável vem primeiro. O gráfico é complementar.
Fonte: `docs/rogplabs-product-plan.md`, "Radar" e "Modelo de conteúdo"; `src/content/radar/`.
Contraexemplo: uma bolinha no gráfico sem página de detalhe não é item do radar. "Sem ela, uma bolinha é apenas um rótulo."

## Registro

Atualização curta e datada sobre um experimento, um vídeo ou uma mudança de decisão: contexto, o que foi feito, o que aprendemos e próxima decisão. Liga-se a um item do radar.
Fonte: plano de produto, "Registro do laboratório"; `src/content/registro/`.
Contraexemplo: um contador "atualizado hoje" sem entrada editorial datada não é registro e deve sair da página.

## Rascunho (`draft: true`)

Registro que existe no repositório mas não aparece no site nem no sitemap.
Fonte: README, "Publicar conteúdo".

## Clínica de Agentes de IA

Oferta piloto retirada em 21/12/2026 por decisão de Rodolfo (item 41 da Central). A página `/clinica` foi removida; a oferta paga da abertura passou a ser a pré-venda dos cursos.
Fonte: hub `ROGPLABS-20261207-Q10`; mensagens da Central de 21/12 e 22/12/2026.

## Pré-venda dos cursos

Três cursos (IA para devs, IA para negócios, Programação com IA) a R$ 99,90 cada, vendidos antes do conteúdo existir. Cada um é um produto com `prevenda.inicio`; sem a data de início o produto não é publicado. Dados em `db/seeds/produtos.json`, abertura em `config/lancamento.json`.
Fonte: decisão de Rodolfo no item 41, 22/12/2026.

## Fila do lançamento

Inscrição com nome, e-mail, WhatsApp opcional e consentimento separado por canal. A posição vem do banco; a indicação (`?ref=<código>`) só move quem indicou depois que a pessoa indicada confirma (e-mail no Listmonk ou mensagem no WhatsApp). Código em `server/services/waitlist.mjs`.
Contraexemplo: preços de kits e workshops são hipóteses (`ROGPLABS-20261207-Q10-SCENARIOS`, rascunho), não oferta.

## Comunidade gratuita

Na V1, a comunidade é gratuita e externa, e é a chamada principal da home. Hoje a superfície aberta é o GitHub Discussions. Uma camada premium depende de demanda validada.
Fonte: hub `ROGPLABS-20261207-Q09`, `ROGPLABS-SYSTEM-20261211-RULES` (aceitos); `CONTRIBUTING.md`.
Contraexemplo: uma issue não é discussão. Issue é para trabalho concreto ou pauta aprovada.

## Pedido

Solicitação de pauta ou trabalho feita pelo formulário do site. O site abre uma issue preenchida para a pessoa revisar, sem publicar em nome dela.
Fonte: README, "Comunidade"; `.github/ISSUE_TEMPLATE/video-request.yml`.

## Contato privado

Solicitação feita em `/contato`, com consentimento e permissões de resposta separadas. É gravada no volume antes da confirmação e entregue ao Twenty com tenant `rogpe`, marca `rogpLabs`, sistema `rogplabs.rogpe.tech` e pipeline `sales`, todos fixados pelo servidor.
Fonte: README, "CRM e mensuração"; `server/domain.mjs`; contrato "public input cannot change company, brand or pipeline".
Contraexemplo: lead entregue ao CRM não prova venda.

## Recibo (`LABS-N-…`)

Registro local do resultado de uma inscrição na newsletter. Uma resposta incerta do provedor mantém o recibo para conferência, e o servidor não faz outro POST com a mesma chave. Recibos sem e-mail expiram em 30 dias.
Fonte: `docs/operacao.md`, "Newsletter"; contratos "newsletter holds ambiguous upstream effects…" e "newsletter never replays an accepted receipt…".
Contraexemplo: HTTP 202 registra o pedido. Entrega e clique de confirmação são provas separadas (`docs/medicao.md`).

## Caderno de protótipos

Lista pública de produção da newsletter no Listmonk: ID 6, UUID `347d53d1-7a7e-4f46-9f11-ae8db196a5d2`, duplo opt-in. A credencial `LISTMONK_LABS_OPTIN_CREDENTIALS` deve enxergar só essa lista.
Fonte: `docs/operacao.md`, "Newsletter"; `docs/historico/lancamento-2026-12.md`, "Lista editorial live".
Contraexemplo: a lista 4 (`cad0f6ec-…`) é a de stage, e a lista `00329d73-…` é a lista original, que desapareceu (`docs/medicao.md`). Nenhuma das duas é a lista de produção atual.

## Duplo opt-in

A inscrição só vale depois que a pessoa clica na confirmação enviada por e-mail. O backend dispara uma única confirmação após a criação inédita de um assinante pendente na lista 6. O envio automático global do Listmonk compartilhado fica desligado.
Fonte: `docs/operacao.md`, "Newsletter".
Contraexemplo: inscrição recebida não prova confirmação.

## Stage (homologação)

Ambiente com `PUBLIC_ORIGIN` próprio, lista 4 e Mailpit. Recusa os UUIDs de produção. A origem de eventos é `urn:rogpe:rogplabs:stage`.
Fonte: `docs/operacao.md`, "Newsletter" e "CRM e mensuração".

## Release e promoção

Release é a imagem `rogplabs-release:<revisão>` construída a partir de um commit revisado e testada no ambiente isolado. Promoção é trocar o serviço Swarm para essa imagem com `scripts/promote-release.sh`, mantendo somente leitura, limites e o volume `rogplabs-production-data:/app/data`.
Fonte: `docs/operacao.md`, "Publicação"; `docs/medicao.md`, "Runtime e reversão".
Contraexemplo: um build que terminou no Dokploy não é release promovível. "Nunca promova uma revisão apenas porque o build terminou."

## Gate

Condição de aceite que bloqueia o lançamento até ter evidência registrada. Exemplos: staging, rollback e revisão do Rodolfo.
Fonte: `docs/historico/lancamento-2026-12.md`.

## Evento consentido

Evento de navegação coletado só após opt-in, com dimensões categóricas permitidas e versão de consentimento. Valores digitados, consulta da URL, IP e texto de elementos nunca entram.
Fonte: README, "CRM e mensuração"; contrato "events require consent version and allow only categorical dimensions".
Contraexemplo: saída e abandono são inferidos, não observados.

## Perfil fixado

Revisão do perfil `rogplabs` no rogp-profiles usada numa entrega. O ponteiro versionado está em `docs/profile-pointer.json` (r8, canal YouTube r4).
Fonte: `docs/profile-pointer.json`; `docs/arquitetura.md`.
