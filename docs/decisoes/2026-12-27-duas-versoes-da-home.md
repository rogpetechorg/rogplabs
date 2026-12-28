# Duas versões da home para medir (27/12/2026)

Fala de Rodolfo, sem correção:

```text
ser faicl de testar qual estar performando melhor nao pode nunca mostrar nada A linha de teste, B cmacanistmo isso nao deve fazer parte
```

## Como foi entendida

Publicar a versão 1 em `/` e a versão 2 em `/inicio/2/` e medir as duas com o público é a leitura do agente, não uma escolha
de Rodolfo por uma direção. Ele ainda pode ficar com uma só ou pedir outra. Por isso `docs/design-decision.json` não mudou.

O que é pedido direto: os nomes das propostas não aparecem no site. `test/system/site.mjs` procura esses nomes em tudo o que
o build gera e falha se achar.

## O que muda

- Marca roxa, tema claro e escuro, logo do frasco. O âmbar e a direção de [23/12](2026-12-23-direcao-bancada.md) saem do site.
- A versão 2 fica fora do sitemap, com canônico `/`. Quem escolhe a versão de cada visita é o servidor. Ela saiu com
  `noindex` até 28/12/2026; como é servida em `/`, isso podia tirar a página inicial da busca.
- As demais páginas têm um só visual. Só a abertura e a lista de cursos mudam entre as versões.
- Página nova `/como-funciona/`.

## Textos que dependem de Rodolfo

- **Sem data de abertura da compra.** O site diz que a compra ainda não abriu e que a lista avisa. Quando abrir, mude
  `HomeSections.astro`, `contato.astro` e `llms.txt.ts`. A página do curso muda sozinha, pelas formas de pagamento abertas.
- **Curso de negócios.** A home descreve o exemplo (conferir notas, cruzar sistemas, pesquisar com fonte e prever cenários), sem
  prometer que o programa cobre os quatro casos. `db/seeds/produtos.json` não mudou.
- **Convites não existem** e não são citados. A indicação por `?ref=` continua como estava.

## Medidas da página Como funciona

Refeitas em 26/12/2026 no commit fddd0ab: projeto com 1.263.949 caracteres sem `pnpm-lock.yaml`, busca com 4.431 caracteres e
pacote com 7.993 tokens. Com 4 caracteres por token, a leitura inicial é de 9,1 mil contra 316 mil. A página diz que é
estimativa de leitura, não a conta final.

## Capturas

As capturas antigas foram recoloridas do âmbar para o roxo, com o mesmo texto. A do portão local perdeu a linha com o caminho
do comando. As três miniaturas dos cursos agora são telas dos exemplos.
