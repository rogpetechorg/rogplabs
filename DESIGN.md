# rogpLabs · sistema visual

Roxo da marca em tema claro e escuro, com uma página inicial em duas versões para medir. Decisão e pendências em
[duas versões da home](docs/decisoes/2026-12-27-duas-versoes-da-home.md). O visual anterior, em grafite e âmbar, está
registrado em [23/12](docs/decisoes/2026-12-23-direcao-bancada.md).

## Cores (tokens em `app/assets/stylesheets/global.css`)

Cada token usa `light-dark()`. Não escreva cor fora dos tokens, exceto em `admin/index.astro`, que não carrega o CSS do site.

| Uso | Claro | Escuro |
| --- | --- | --- |
| Fundo | `#ffffff` | `#19112f` |
| Superfície | `#f1edff` | `#241a42` |
| Campo de cor (abertura, moldura da foto) | `#bcabff` | `#42279f` |
| Texto | `#1c1433` | `#f5f2ff` |
| Texto de apoio | `#544a70` | `#c6bee0` |
| Ação, seleção e foco | `#5a35c8` | `#bcabff` |
| Aprovado | `#0f6b46` | `#86e0b2` |
| Erro | `#b02a1e` | `#ffa99f` |

A logo é roxa no claro e branca no escuro. Âmbar não faz parte da marca. Verde aparece só em "Adotar" e em teste aprovado.

## Tema

O site segue o sistema. O botão do cabeçalho troca o tema e guarda a escolha em `localStorage` (`rogplabs_tema`); quando
a escolha volta a coincidir com o sistema, a chave some. Um script no `<head>` aplica a escolha antes da primeira pintura.

## Tipografia (OFL)

Bricolage Grotesque em tudo. Spline Sans Mono só em código e nome de arquivo. Literata nos títulos da versão 2 da home,
da página do curso e da compra.
As fontes de reserva têm medidas ajustadas para a troca não mover a página.

## Forma e componentes

- Raio de 8px em controles e 14px em painéis. Sem sombra e sem degradê: a separação vem da superfície e da linha de 1px.
- Um botão principal no topo. Nas duas homes ele fica na abertura, e o cabeçalho não repete.
- Link de leitura sublinhado (`.text-link`), sem seta. Alvos de toque com pelo menos 44px.
- Formulário com erro na página: classe `.com-erros`, `data-error` no campo e `app/javascript/validity.ts`. A compra usa as
  mensagens do servidor em `app/javascript/checkout.ts`.
- Menu do celular: `<details>`. Fecha com Esc e com toque fora, e o foco volta ao botão.
- Animação só com conteúdo real, uma vez, em até 5 segundos. Com movimento reduzido, a página sai no estado final.
  A exceção é a espera do QR Code do Pix: os três cantos do código pulsam devagar até ele chegar, e ficam parados com movimento reduzido.

## Curso e compra

`app/assets/stylesheets/compra.css`, com tudo dentro de `.loja`. O curso abre com uma foto de borda a borda. A compra tem o formulário à
esquerda e a foto do momento à direita; no celular, a foto vira uma faixa no topo.

- Raio de 3px. O único degradê permitido é o escurecimento da foto atrás do texto.
- Uma etapa por vez, na mesma página (`recursos/[id]/comprar.astro`). Uma foto por momento, sem repetir na mesma tela.
- As três datas (`LinhaDatas.astro`) vêm da turma cadastrada e de `app/models/withdrawal.mjs`, a mesma conta do pedido. Nunca escreva o dia à mão.
- Os blocos do curso entram ao rolar só com CSS. Sem suporte, sem JavaScript ou com movimento reduzido, já aparecem no lugar.

## Área do cliente

`/acesso/` é uma página só, com `area.css` e `member.ts`. O endereço depois do `#` diz a tela, então Voltar funciona.

- O curso comprado é a primeira coisa da página. Recibo, devolução e ajuda ficam logo abaixo, em linhas.
- As datas do painel vêm do pedido gravado, em ordem de calendário.
- O guia da primeira visita (`guide.ts`) tem até três passos, aparece uma vez por navegador, fecha com Esc e abre de novo em "Ver o guia". Não
  cobre a página nem toma o foco sozinho.

## Página inicial

| Versão | Arquivo | Abertura | Cursos |
| --- | --- | --- | --- |
| 1 | `app/views/pages/index.astro`, `home-1.css`, `home-1.ts` | Foto e as quatro etapas de um teste | Um embaixo do outro |
| 2 | `app/views/pages/inicio/2/index.astro`, `home-2.css`, `home-2.ts` | Ciclo que só abre a saída quando o teste passa | Em abas |

O que vem depois dos cursos é igual nas duas (`HomeSections.astro`, `home.css`), assim como os exemplos (`Exemplo.astro`,
`exemplos.css`, `exemplos.ts`) e os dados (`app/helpers/catalog.ts`, `app/helpers/exemplos.ts`). `<html data-v>` diz qual
foi servida. A versão 2 também é servida em `/`, então usa só endereços absolutos e nunca lê `location.pathname`.

**Nomes de trabalho das propostas não aparecem no site**, nem em classe, id, arquivo ou comentário. `pnpm run check:site` confere.

## Imagens

- Retrato de Rodolfo: `public/fotos/rodolfo.webp`, o original em preto e branco, com o fundo original. Pode cortar e reduzir. Não pode
  passar por IA, colorir, retocar nem recortar a pessoa do fundo (Rodolfo, 29/12/2026). Uma vez por página.
- Fotos de banco: origem, autor e licença em [docs/fotos.md](docs/fotos.md). Nunca apresente a pessoa da foto como cliente ou aluna.
- Capturas: `public/capturas/`, 1600×900, ligadas ao radar e aos produtos em `app/helpers/captures.ts`. Terminais são
  redesenhados com o texto original, sem caminhos internos.
- Exemplos com dados inventados dizem "dados fictícios". O exemplo de negócios nunca é um chat de atendimento.
- Ícones em `public/icones/` e `public/favicon.svg`; manifesto em `public/manifest.json`.
- Card social: edite `public/rogplabs-social-card.svg` e exporte o PNG de 1200×630, com até 300 KB.
