# rogpLabs · sistema visual

Direção C, Bancada, escolhida por Rodolfo em 23/12/2026 ([evidência](docs/decisoes/2026-12-23-direcao-bancada.md),
`docs/design-decision.json`). O site parece a bancada do laboratório: superfície escura, material real e metadado em mono.

## Cores (tokens em `app/assets/stylesheets/global.css`)

- Grafite `#131416` no fundo, `#18191c` em faixas e rodapé, `#1d1e22` em superfícies, `#26272c` no hover.
- Osso `#ece8df` no texto, `#d6d2c8` no secundário, `#a19e95` no apoio.
- Âmbar `#ffb23f` é a única cor de ação: botão principal, seleção, links de leitura e foco. Texto sobre âmbar em `#1a1300`.
- Verde `#8fd4ae` só em "Adotar" e em aprovação. Erro `#ff9c8f`. Réguas `#2f3036`; bordas de campo `#7d7a73`.

## Tipografia (OFL)

Bricolage Grotesque nos títulos e na interface. Spline Sans Mono em datas, contagens, nomes de arquivo e rótulos de ficha.
Títulos com entrelinha perto de 1 e texto entre 1.5 e 1.6.

## Forma e componentes

- Raio de 4px em controles e 6px em painéis. Nenhuma sombra: a profundidade vem do tom da superfície e da régua de 1px.
- Botão principal âmbar com altura mínima de 44px, um por tela ou formulário. O aviso de medição usa osso para não competir.
- Link de leitura `.text-link` com seta âmbar. Dentro de frase, link sublinhado, sem seta.
- Foco: contorno de 2px âmbar. Campo com erro: borda e barra lateral em `--color-error`, mensagem junto do campo. Espera: botão
  desabilitado e `role="status"`.
- Home: `app/views/pages/index.astro`, `app/assets/stylesheets/home.css`, `app/views/components/CourseTabs.astro` e
  `app/views/components/WaitlistForm.astro`.
- Radar e loja compartilham os filtros de `app/javascript/filters.ts`. Loja, compra e área do membro ficam em
  `app/assets/stylesheets/recursos.css`.
- Área do membro: `app/views/pages/acesso/index.astro` e `app/javascript/member.ts`. Trilho de aulas, palco e abas Aula, Prompts e
  Arquivos. As teclas J e K trocam de aula com o foco dentro da área. O progresso fica no navegador e a tela diz isso.

## Imagens

- Pessoas: só fotos do banco Photo Booth. Hoje, PB03 na abertura e PB06 em "Quem conduz" (`public/fotos/`).
- Prova: capturas reais em `public/capturas/`, 1600×900, com legenda "Captura real". O vínculo com radar e produto fica em
  `app/helpers/captures.ts`. Terminais e arquivos são redesenhados com o texto original, sem caminhos do servidor.
- Quando uma aula for gravada, troque a captura pelo quadro da aula. Não publique imagem gerada por IA sem identificação.
- Card social: edite `public/rogplabs-social-card.svg` e exporte o PNG de 1200×630.
