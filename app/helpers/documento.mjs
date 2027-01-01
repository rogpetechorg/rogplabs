// CPF e CNPJ: a mesma regra no navegador e no servidor. O CNPJ pode ter letras nas 12 primeiras posições.
const SHAPE = /^(?:\d{11}|[0-9A-Z]{12}\d{2})$/;
const WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

export const cleanDocument = value => String(value ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');

// Cada letra vale o código dela na tabela ASCII menos 48, como define a Receita. Nos dígitos, dá o próprio dígito.
const digit = (base, weights) => {
  const rest = weights.reduce((total, weight, i) => total + (base.charCodeAt(i) - 48) * weight, 0) % 11;
  return rest < 2 ? 0 : 11 - rest;
};
const down = from => Array.from({ length: from - 1 }, (_, i) => from - i);

// Documento sem pontuação e em maiúsculas, ou '' se não for válido.
export function validCpfCnpj(value) {
  const text = cleanDocument(value);
  if (!SHAPE.test(text) || /^(.)\1+$/.test(text)) return '';
  const [first, second] = text.length === 11 ? [down(10), down(11)] : [WEIGHTS, [6, ...WEIGHTS]];
  return digit(text, first) === Number(text.at(-2)) && digit(text, second) === Number(text.at(-1)) ? text : '';
}

// Pontuação enquanto a pessoa digita. Letra ou mais de 11 posições: é CNPJ.
export function formatDocument(value) {
  const text = cleanDocument(value).slice(0, 14);
  const cnpj = text.length > 11 || /[A-Z]/.test(text);
  const [cuts, marks] = cnpj ? [[2, 5, 8, 12], ['.', '.', '/', '-']] : [[3, 6, 9], ['.', '.', '-']];
  return [...text].map((char, i) => { const at = cuts.indexOf(i); return at < 0 ? char : marks[at] + char; }).join('');
}
