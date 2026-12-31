// Fotos do site. Origem, autor e licença de cada uma: docs/fotos.md.
// [largura, altura] do arquivo grande; o menor tem sempre 800 px de largura (o retrato, 640).
const medidas = {
  anotacao: [1400, 933],
  caderno: [1400, 934],
  'cafe-papeis': [1200, 1672],
  'celular-rua': [1300, 1950],
  'leitura-amarela': [1800, 1201],
  livros: [1600, 1067],
  'maos-mesa': [1400, 934],
  'maos-teclado': [1400, 934],
  'mesa-janela': [1800, 1202],
  'mesa-plantas': [1800, 1200],
  rodolfo: [1120, 1400],
  sorriso: [1800, 1200],
} as const;
export type Foto = keyof typeof medidas;

export function foto(nome: Foto) {
  const [width, height] = medidas[nome];
  const menor = nome === 'rodolfo' ? 640 : 800;
  return { src: `/fotos/${nome}.webp`, srcset: `/fotos/${nome}-${menor}.webp ${menor}w, /fotos/${nome}.webp ${width}w`, width, height };
}
