# rogpLabs · sistema visual

Direção escolhida por Rodolfo em 22/12/2026 a partir de referências da Thoughtworks
([evidência](docs/decisoes/2026-12-22-direcao-referencias.md), `docs/design-decision.json`). Usamos as ideias de
estrutura, não a marca: cores, fontes e textos são do rogpLabs.

## Cores (tokens em `app/assets/stylesheets/global.css`)

- Tinta `#141518`, fundo branco, painel `#edf0f3`, régua `#d8dbe0`.
- Violeta da marca `#5b46b2` (hover `#47358f`): ação principal, aba selecionada, chevrons e foco.
- Verde-petróleo `#1b6f69`: só números e medidas.
- Faixa escura `#14151a` (barra do radar e rodapé). Erro `#9a2f2a`. Estados do radar mantêm suas cores semânticas.

## Tipografia (OFL)

Zilla Slab 600/700 nos títulos, IBM Plex Sans (variável) no texto, JetBrains Mono em datas e metadados.
Títulos de seção `clamp(2rem…2.75rem)`, herói `clamp(2.5rem…4rem)`, entrelinha 1.04–1.1 nos títulos e 1.6–1.7 no texto.

## Forma e componentes

- Cantos retos (raios 0) e nenhuma sombra. Seções separadas por régua de 1px ou painel cinza.
- Botão principal violeta, 600, altura mínima 44px (`.button-large` 56px no herói). Um botão principal por tela.
- Link de leitura `.text-link`: texto 600 com chevron violeta que avança no hover.
- Foco: contorno 2px violeta. Campos: borda 1px, erro com barra de 3px à esquerda e mensagem entre rótulo e campo;
  espera com botão desabilitado e `role="status"`.
- Home (`app/views/pages/index.astro`, `app/assets/stylesheets/home.css`): herói dividido com foto real, números, abas verticais de
  cursos (`app/views/components/CourseTabs.astro`, WAI-ARIA, `hidden="until-found"`), faixa do radar, quem conduz, lista
  (`app/views/components/WaitlistForm.astro`) e pedidos.
- Páginas internas: `.page-hero` em painel cinza.

## Imagens

Na abertura e em “Quem conduz”, Rodolfo autorizou duas composições com os retratos do banco oficial de dezembro (Flow) e cenário de estúdio gerado no ChatGPT. Os recortes preservam os rostos do banco. Arquivos em `public/fotos/rodolfo-estudio-*`, sem EXIF, em WebP e JPEG.
Capturas de aula entram quando as turmas forem gravadas. Nada de ilustração gerada no lugar de prova.
