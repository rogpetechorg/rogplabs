// CPF e CNPJ, com e sem letras. O CNPJ com letras é o exemplo publicado pela Receita Federal.
import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDocument, validCpfCnpj } from '../../app/helpers/documento.mjs';

test('aceita CPF, CNPJ de números e CNPJ com letras, com ou sem pontuação', () => {
  assert.equal(validCpfCnpj('529.982.247-25'), '52998224725');
  assert.equal(validCpfCnpj('11.222.333/0001-81'), '11222333000181');
  assert.equal(validCpfCnpj('12.abc.345/01de-35'), '12ABC34501DE35');
});

test('recusa dígito trocado, tamanho errado, repetição e letra fora do lugar', () => {
  for (const value of ['529.982.247-24', '12.ABC.345/01DE-36', '1234', '111.111.111-11', '12ABC34501DE3X', '5299822472A', '', null, undefined]) assert.equal(validCpfCnpj(value), '', String(value));
});

test('pontua enquanto a pessoa digita', () => {
  for (const [value, expected] of [['529', '529'], ['5299', '529.9'], ['52998224725', '529.982.247-25'], ['529982247251', '52.998.224/7251'],
    ['12a', '12.A'], ['12abc34501de35', '12.ABC.345/01DE-35'], ['12abc34501de35999', '12.ABC.345/01DE-35']]) assert.equal(formatDocument(value), expected);
});
