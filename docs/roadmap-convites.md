# Roadmap: layout em roxo, convites e compartilhamento

Estado: **proposta de 24/12/2026, aguarda Rodolfo** nos convites, que não existem no site. A fase 1 (marca e layout) segue
[duas versões da home](decisoes/2026-12-27-duas-versoes-da-home.md), com outra decisão sobre direção e data de abertura.
Prévia privada: `https://claude.ai/artifact/2SzFLeSB5KRbaULKSUVhji`. Cópia local: `.launch-local/design-2026-12-24/`.

## Pedido de 24/12/2026

- Fotos integradas à página, com cor e imagem, e exemplos reais no lugar de barras que parecem carregamento.
- Tema claro e escuro. Logo oficial roxa e branca, o frasco `rogplabs.png` do hub, no lugar do âmbar.
- Entrada que fale dos primeiros, com convites no espírito do Nubank, sem "membros fundadores". Essa expressão não
  existe no código do Labs em 24/12; a regra vale para os textos novos.
- Convite fácil de mandar, com descrição e imagem, e escassez verdadeira.

## Exemplo de "IA para negócios"

Rodolfo recusou em 24/12 o exemplo de atendimento por chat: IA na empresa não se resume a conversa. O exemplo novo tem
quatro casos com dados fictícios e contas calculadas na própria página:

| Caso | O que mostra | Ação proposta |
| --- | --- | --- |
| Conferir notas | Nota fiscal comparada com o pedido de compra | Segurar o pagamento da nota com diferença |
| Cruzar sistemas | Anúncios, loja e estoque lidos a cada venda | Pausar o anúncio e adiantar a compra |
| Pesquisar com fonte | Resposta com arquivo e trecho de onde saiu | Avisar o fornecedor dentro do prazo |
| Prever cenários | Estoque em três cenários e um escolhido pela pessoa | Preparar o pedido de compra |

Cada caso abre os arquivos que o agente consulta, no padrão do rogp-templates: `knowledge/` (termos e relações do
negócio), `skills/` (procedimento), o script e o `STATE.md`. Autorizar ou recusar grava a decisão no `STATE.md`.

Na fase 1, o resumo do curso em `db/seeds/produtos.json` recebe o mesmo texto. Como ele descreve o que a turma vai
aprender, Rodolfo confirma antes que o programa cobre os quatro casos.

## Como funciona e páginas internas

Pedido de Rodolfo em 24/12: mostrar o rogp-templates inteiro para quem é leigo e fazer os links do menu funcionarem.

- **Como funciona:** uma tarefa real (`fe6fbc5`, data de início dos cursos) em oito passos: pedir, buscar, entender,
  preparar, fazer, conferir, salvar e continuar. Cada passo acende as pastas usadas. A página também explica o custo de
  leitura, as permissões do MCP e quando usar cada script. No site, vira página própria, com link no menu.
- **Medidas usadas na página:** projeto com 1.016.099 caracteres, busca com 4.581 e pacote com 7.992 tokens. A conta
  usa 4 caracteres por token e mostra leitura, não custo final. Refazer a medida antes de colocar no site.
- **Páginas na prévia:** Radar, Registros, Cursos, compra simulada e área do cliente, com o conteúdo de `app/content/`
  e `db/seeds/produtos.json`.
- **E2E do site real:** `pnpm run test:e2e` (`test/system/loja.mjs`) percorre menu, radar, registro, compra por Pix,
  área do cliente, link por e-mail e download, com Asaas e e-mail simulados. Roda à parte do portão, porque exige o
  Playwright. Fica como critério de pronto das fases 1, 2 e 3.

## Decisões que faltam

| # | Decisão | Sugestão | Bloqueia |
| --- | --- | --- | --- |
| 1 | Direção visual | A, Linha de teste | Fase 1 |
| 2 | Lugares e convites | 100 lugares, 3 convites por pessoa | Fase 2 |
| 3 | Ganho dos primeiros | Comprar 24 h antes: 27/12 para eles, 28/12 para todos | Fase 2 e texto da abertura |

A sugestão 3 muda a abertura geral já anunciada para 27/12. Se a data ficar igual para todos, é preciso outro ganho
concreto, e o site não pode prometer vantagem que não existe.

## Como o convite funciona

1. **Sem convite:** "Pedir meu convite" usa a fila atual (`POST /api/fila`).
2. **Com convite:** `/convite/<código>` mostra quem convidou, o que é e até quando vale. Abrir a página não gasta o
   convite, porque os robôs que montam a prévia do link também abrem.
3. **Aceitar:** reserva o convite por 48 h. O lugar só conta depois da confirmação por e-mail ou WhatsApp. Sem
   confirmação, o convite volta para quem enviou.
4. **Confirmado:** a pessoa recebe o número do lugar e os próprios convites.

Regras: um uso por código; o servidor conta e trava a disputa pelo último lugar; ninguém convida a si mesmo; e-mail e
telefone repetidos devolvem a inscrição existente. Lugares e prazos nunca reiniciam. Esgotou, a página diz que esgotou
e oferece a fila. Quem convida manda o próprio link, e o site não pede contato de terceiros. O primeiro nome só
aparece se a pessoa autorizar; sem isso, o texto é "Você recebeu um convite".

## Desenho técnico

| Parte | Onde | Observação |
| --- | --- | --- |
| Regras e formato | `app/models/invite.mjs` | Estados: disponível, reservado, usado |
| Operações | `app/services/invites.mjs` | Dentro de `locked('fila')`; confirmação chama o serviço de convites |
| Persistência | coleção `invites` em `lib/store.mjs` | Inscrições existentes recebem convites por tarefa que pode repetir sem duplicar |
| API | `config/routes.mjs` | Consulta e aceite, com limite por endereço |
| Página | `app/views/pages/convite/[codigo].astro` | `prerender = false`, `noindex`, sem dado pessoal além do nome autorizado |
| Parâmetros | `config/lancamento.json` | Lugares, convites, validade e datas, sem número no código |
| Compartilhar | `app/views/components/Compartilhar.astro` | `navigator.share` após o toque; sem suporte, links e copiar |
| Administração | tela, chave de API e `pnpm labs` | Ver, conceder e revogar, com auditoria |

O `?ref=` atual continua válido para links já enviados. A decidir na fase 2: manter ou retirar o bônus de 5 posições.
A medição usa os oito eventos já aprovados; aceites e confirmações saem do servidor.

## Fases

### 1. Marca e layout · 24 e 25/12

- Logo em SVG; favicon em SVG e PNG de 48 e 96 px; ícone Apple de 180 px; manifesto com 192 e 512 px.
- Tokens claro e escuro com `light-dark()`, seguindo o sistema, troca manual lembrada e sem piscar ao abrir.
- Direção escolhida em home, radar, registro, cursos, compra e área do membro.
- Retratos aprovados, com a nota "foto tratada com IA".

Pronto quando: contraste AA nos dois temas, 390 e 1440 px sem estouro, teclado e movimento reduzido conferidos,
`DESIGN.md` e `docs/design-decision.json` atualizados, portão local verde.

### 2. Convite essencial · 25 e 26/12

- Modelo, serviço, rotas, página, painel dos convites e compartilhamento.
- Prévia do link com título, descrição e imagem de 1200 × 630.

Pronto quando os testes cobrem: dois aceites ao mesmo tempo, convite vencido, repetido, revogado, próprio, último
lugar, robô de prévia, nome não autorizado e repetição da tarefa de migração.

### 3. Homologação e abertura · 26 e 27/12

- Conferir em homologação e testar o link em WhatsApp, LinkedIn e Instagram.
- Só Rodolfo leva para produção. Venda real ainda depende da chave de produção do Asaas e da revisão jurídica.

**Plano B:** se a fase 1 não for aceita até o fim de 25/12, abre a versão atual. Se só a fase 2 atrasar, abre o layout
novo com a fila e a indicação de hoje, sem falar em lugares limitados.

### 4. Compartilhar melhor · até 03/01

- Imagem por convite com o número do lugar, arte 1080 × 1920 e aviso de aceite nos canais autorizados.
- Painel de enviados, aceitos e confirmados.

### 5. Busca e respostas de IA · até 11/01

- Página de curso com programa, pré-requisitos, autoria e perguntas reais.
- Radar com pergunta, método, resultado e data. É o conteúdo próprio que o Google recomenda.
- `Course` e `ItemList` nos três cursos; Search Console.
- `llms.txt` continua, sem investimento novo.

## Metas de qualidade

LCP até 2,5 s, INP até 200 ms e CLS até 0,1. Foto principal até 110 KB, com prioridade de carga. Imagem social até
300 KB. JavaScript da home só para fila, tema, compartilhar e exemplos.

## Pesquisa

| Achado | Consequência | Fonte |
| --- | --- | --- |
| Em 2016 o Nubank tinha o botão "Pedir meu convite"; o relato secundário fala em mais de 200 mil na fila até o fim de 2015. O Nubank negou que o cartão fosse obtido por convite, e não achei a cota por cliente | Usamos o espírito; três convites é escolha nossa | [Mundo das Marcas](https://mundodasmarcas.blogspot.com/2016/02/nubank.html), [Brazil Journal](https://braziljournal.com/o-cartao-roxo-que-tem-fila-de-espera-e-desafia-os-bancos) |
| A Robinhood mostrava a posição e a indicação logo após o cadastro. Os números variam entre blogs | Número e convites aparecem na mesma tela | [First 1000](https://www.first1000.co/blog/robinhood) |
| WhatsApp pede título, descrição, URL e imagem de até 600 KB; 80 caracteres de descrição bastam. Há relatos de falha acima de 300 KB | Imagem até 300 KB e texto curto | [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/) |
| O Google diz que `llms.txt`, texto fatiado e marcação especial não são necessários; pede conteúdo próprio | Fase 5 investe nos testes do radar | [Google](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) |
| O resultado "Course info" foi retirado; a lista de cursos segue documentada, em inglês | Marcação simples, sem prometer destaque | [Google](https://developers.google.com/search/docs/appearance/structured-data/course) |
| Escassez falsa pode ser publicidade enganosa ou prática abusiva | Limite real, conferível e sem contador que reinicia | [Conjur](https://www.conjur.com.br/2026-mar-06/dark-patterns-no-e-commerce-brasil-esta-atrasado-em-relacao-a-europa/) |
| O compartilhamento nativo exige toque, HTTPS e checagem de suporte | Sempre há copiar link | [web.dev](https://web.dev/articles/web-share) |

As fontes sobre Nubank, Robinhood e escassez foram lidas pelo resumo da busca. As da Meta e do Google foram abertas.
