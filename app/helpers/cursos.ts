// Apresentação dos cursos nas telas de compra e na área do cliente. Nome, preço e datas vêm do produto cadastrado.
// Os passos descrevem o exemplo interativo da página (app/helpers/exemplos.ts), não o programa das aulas.
import type { Foto } from './fotos';

export interface Curso {
  frase: string; publico: string; quem: string; passos: [string, string][];
  foto: Foto; alt: string; pos: string; foto2: Foto; alt2: string;
}

export const cursos: Record<string, Curso> = {
  'curso-ia-para-devs': {
    publico: 'Para quem já programa', frase: 'Peça uma mudança ao agente, veja o teste falhar e só entregue quando ele passar.',
    quem: 'Você já escreve código e quer que a IA ajude sem quebrar o que funciona.',
    passos: [
      ['Peça com limite', 'Diga o que muda, o que não muda e como conferir.'],
      ['Deixe o teste falhar', 'A primeira resposta parece certa. O teste mostra onde ela erra.'],
      ['Entregue com prova', 'O agente corrige, o teste passa e você revisa antes de integrar.'],
    ],
    foto: 'mesa-plantas', alt: 'Homem de camisa azul trabalha no computador, cercado de plantas.', pos: '42% 40%',
    foto2: 'maos-teclado', alt2: 'Mãos digitando em um notebook sobre uma mesa clara.',
  },
  'curso-ia-para-negocios': {
    publico: 'Para quem decide onde a IA entra na empresa', frase: 'O agente confere as notas e mostra a diferença. A decisão de pagar continua com uma pessoa.',
    quem: 'Você cuida de processos ou de uma equipe e quer saber o que dá para entregar à IA, e o que não dá.',
    passos: [
      ['Reúna o que chegou', 'Notas, pedidos e contratos na mesma mesa, com a origem de cada número.'],
      ['Ache a diferença', 'O agente compara linha por linha e aponta o que não bate.'],
      ['Decida com a conta na mão', 'Ele propõe. Quem segura ou libera o pagamento é você.'],
    ],
    foto: 'leitura-amarela', alt: 'Mulher lê um documento no notebook, com a mão no queixo, diante de uma parede amarela.', pos: '50% 30%',
    foto2: 'cafe-papeis', alt2: 'Mulher de óculos lê papéis em uma mesa de café.',
  },
  'curso-programacao-com-ia': {
    publico: 'Para quem quer começar', frase: 'Mude um valor, veja o resultado mudar junto e entenda por quê.',
    quem: 'Você nunca programou, ou parou no começo, e quer aprender fazendo coisas pequenas que funcionam.',
    passos: [
      ['Leia antes de escrever', 'Um código curto, em português, que divide a conta do restaurante.'],
      ['Mude um valor', 'Troque quatro pessoas por seis e tente adivinhar o resultado.'],
      ['Confira a conta', 'Compare com o que você esperava. É assim que se aprende a confiar no código.'],
    ],
    foto: 'mesa-janela', alt: 'Mulher de óculos usa o notebook na mesa da sala, perto da janela.', pos: '45% 55%',
    foto2: 'caderno', alt2: 'Pessoa desenha um rascunho em um caderno pautado.',
  },
};
