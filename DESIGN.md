# rogpLabs · sistema visual

Roxo da marca em tema claro e escuro, com uma página inicial em duas versões para medir. Decisão e pendências em
[duas versões da home](docs/decisoes/2026-12-27-duas-versoes-da-home.md). O visual anterior, em grafite e âmbar, está
registrado em [23/12](docs/decisoes/2026-12-23-direcao-bancada.md).

## Cores (tokens em `app/assets/stylesheets/global.css`)

Cada token usa `light-dark()`. Não escreva cor fora dos tokens, exceto em `admin/index.astro`, que não carrega o CSS do site.

| Uso | Claro | Escuro |
| --- | --- | --- |
| Fundo | `#ffffff` | `#121214` |
| Superfície | `#f5f5f7` | `#1d1d20` |
| Campo (abertura, moldura da foto) | `#e9e9ec` | `#2a2a2f` |
| Texto | `#17161a` | `#f7f7f8` |
| Texto de apoio | `#55545c` | `#c2c1c9` |
| Ação, seleção e foco | `#5a35c8` | `#c3b5ff` |
| Aprovado | `#0f6b46` | `#86e0b2` |
| Erro | `#b02a1e` | `#ffa99f` |

Fundo e superfície são neutros. O roxo fica na logo, na ação, na seleção e no foco; não pinta faixa nem painel (Rodolfo, 29/12/2026).
A logo é roxa no claro e branca no escuro. Âmbar não faz parte da marca. Verde aparece só em "Adotar" e em teste aprovado.

## Tema

O site abre no claro para todo mundo, mesmo com o aparelho no escuro. O botão do cabeçalho liga o escuro e guarda a escolha em
`localStorage` (`rogplabs_tema`); voltar ao claro apaga a chave. Um script no `<head>` aplica a escolha antes da primeira pintura.

## Tipografia (OFL)

Bricolage Grotesque em tudo. Spline Sans Mono só em código e nome de arquivo. Literata só nos títulos da versão 2 da home.
As fontes de reserva têm medidas ajustadas para a troca não mover a página.

## Forma e componentes

- Raio de 8px em controles e 14px em painéis. Sem sombra e sem degradê: a separação vem da superfície e da linha de 1px.
- Um botão principal no topo. Nas duas homes ele fica na abertura, e o cabeçalho não repete.
- Link de leitura sublinhado (`.text-link`), sem seta. Alvos de toque com pelo menos 44px.
- Formulário com erro na página: classe `.com-erros`, `data-error` no campo e `app/javascript/validity.ts`. A compra usa as
  mensagens do servidor em `app/javascript/checkout.ts`.
- Telefone: `PhoneField.astro` e `app/javascript/phone.ts`. Bandeira e código de qualquer país, máscara enquanto digita e envio em
  E.164 (`phoneValue`). A biblioteca de números só é baixada quando alguém entra no campo.
- Pedido de teste: `RequestForm.astro`, até 5 links, enviado para `/api/sugestoes`. Aparece em `/admin/`, aba Pedidos de teste.
- Menu do celular: `<details>`. Fecha com Esc e com toque fora, e o foco volta ao botão.
- Animação só com conteúdo real, uma vez, em até 5 segundos. Com movimento reduzido, a página sai no estado final.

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

- Pessoas: `public/fotos/abertura*.webp` e `autor*.webp`, retratos reais tratados com IA, com a nota visível na home. Não gere
  imagem de pessoa nem altere rosto ou corpo.
- Capturas: `public/capturas/`, 1600×900, ligadas ao radar e aos produtos em `app/helpers/captures.ts`. Terminais são
  redesenhados com o texto original, sem caminhos internos.
- Exemplos com dados inventados dizem "dados fictícios". O exemplo de negócios nunca é um chat de atendimento.
- Ícones em `public/icones/` e `public/favicon.svg`; manifesto em `public/manifest.json`.
- Card social: edite `public/rogplabs-social-card.svg` e exporte o PNG de 1200×630, com até 300 KB.
