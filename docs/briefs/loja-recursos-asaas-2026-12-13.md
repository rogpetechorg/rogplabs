# Brief: biblioteca de recursos com pagamento Asaas no rogpLabs (2026-12-13)

**Decisão do responsável (2026-12-13, conversa do site rogpe.tech r17):** tudo o que é aula, mini-curso,
kit de prompts, pack de skills e arquitetura de agentes fica no rogpLabs, com pagamento e acesso
funcionando aqui. A rogpe.tech só aponta para cá (hub `rogpe-tech` `boundaries.courses_owner`).
Os produtos e preços também se decidem aqui.

## O que precisa existir e funcionar

1. **Catálogo `/recursos`** extensível por configuração (um item = id, tipo, título, resumo, preço, entregáveis):
   aula gratuita, mini-curso (3 vídeos), kit de prompts operacionais, pack de skills e arquitetura de agentes.
2. **Pagamento Asaas API v3**: Pix com liberação na confirmação (webhook) e cartão pela `invoiceUrl`.
   Reaproveitar a integração já madura do `rogpGames` (Pix, boleto, recibo, webhooks: `rogpGames/docs/delivery/`)
   em vez de reescrever.
3. **Área do cliente `/acesso`**: entrada sem senha (link ou código por e-mail), player das aulas, copiar
   prompt em um clique, download das skills; acesso liberado só depois do pagamento confirmado.
4. **Itens gratuitos** sem checkout, com e-mail para entrega (Listmonk já usado no projeto).
5. Medição: visita ao catálogo, início de checkout, pagamento confirmado, primeiro acesso.

## Ainda sem registro (decidir antes de publicar preço)

- Lista final de produtos e preços. O hub `rogplabs` só tem hipóteses: kits R$ 39–97, workshops R$ 69–149,
  Clínica de Agentes R$ 149 (5 vagas). O brief da rogpe.tech citou mini-curso a R$ 60, sem registro.
- Quem produz cada conteúdo e quando fica pronto. Item sem conteúdo pronto não entra no catálogo.

## Integração com a rogpe.tech

A home da rogpe.tech terá um bloco "Recursos" com 3–4 itens e o link "Ver biblioteca completa", apontando para
`https://rogplabs.rogpe.tech/recursos/` (com `utm_source=rogpe.tech`). Enquanto a rota não existir, o link
vai para a home do rogpLabs.
