# rogpLabs · sistema visual (direção C, caderno de evidências)

Status: **reprovada por Rodolfo em 21/12/2026.** Descreve o estilo provisório ainda usado em `/recursos`,
`/recursos/[id]` e `/acesso` até a escolha entre as novas pranchas A, B e C (`docs/design-decision.json`). Metodologia Unslop de Damir Sokolovsky (CC BY 4.0).

- **Produto.** Publicação viva de experimentos e decisões sobre tecnologia, com recursos pagos que saem desses experimentos.
- **Caráter.** Criterioso, legível, convidativo.
- **Mundo.** Papel, tinta, margem editorial, fichas de arquivo.
- **Momento.** A ficha de arquivo (`src/components/RecursoFicha.astro`): pautada, margem vermelha, aba com o tipo, carimbo "do radar".
- **Assinatura.** Recomendação e data juntas; cada recurso mostra de qual decisão do radar veio.

## Cores

Papel `--color-canvas #f4f2ed`, superfície `#fbfaf7`, tinta `#17181b`, violeta `--color-accent #523ea3` (uma cor de marca).
Semânticas: verde `#286448` (pago, adotar), âmbar `#87501d` (preço a confirmar), erro `#9a2f2a`.

## Tipografia

Space Grotesk (títulos, OFL), Inter (texto, OFL), JetBrains Mono (metadados e números, OFL). Pesos 400 e 500.

## Componentes

- Botões e campos: raio 8px, altura mínima 44px, foco 2px violeta (`src/styles/global.css`).
- Campo com erro: mensagem entre a dica e o campo, barra de 3px à esquerda, borda 2px (`src/styles/recursos.css`, `.field`).
- Espera: botão desabilitado com texto do que está acontecendo; status do Pix com `role="status"`.
- Arquivos: `src/styles/recursos.css`, `src/components/RecursoFicha.astro`, `src/scripts/checkout.ts`.
