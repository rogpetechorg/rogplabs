// Exemplos dos cursos: textos e dados fictícios mostrados na home e na página de cada curso.
// As contas ficam em funções para a página gerada e o navegador chegarem ao mesmo número.
const reais = (valor: number, centavos = false) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: centavos ? 2 : 0 });
const dias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

// Para quem é o curso e o que o exemplo ao lado mostra. Não descreve o programa das aulas.
export const apresentacao: Record<string, { publico: string; exemplo: string }> = {
  'curso-ia-para-devs': { publico: 'Para quem já programa.', exemplo: 'No exemplo, você pede uma mudança ao agente, o teste falha, ele corrige e só então entrega.' },
  'curso-ia-para-negocios': { publico: 'Para quem decide onde a IA entra na empresa.', exemplo: 'No exemplo, o agente confere notas, cruza sistemas, pesquisa com fonte e prevê cenários. A decisão fica com uma pessoa.' },
  'curso-programacao-com-ia': { publico: 'Para quem quer começar.', exemplo: 'No exemplo, você mexe nos valores e vê o código e o resultado mudarem juntos.' },
};

/** Estoque de 120 peças, venda média de 10 por dia e reposição em 6 dias. */
export function preverEstoque(variacao: number) {
  const vendas = 10 * (1 + variacao / 100);
  const dura = Math.floor(120 / vendas);
  const comprar = Math.max(0, dura - 6);
  return {
    vendas: vendas.toLocaleString('pt-BR'),
    dura: dias(dura),
    comprar: comprar ? dias(comprar) : 'Hoje',
    alerta: comprar < 3,
    variacao: variacao === 0 ? 'seguem iguais' : `${variacao > 0 ? 'sobem' : 'caem'} ${Math.abs(variacao)}%`,
    conclusao: `No seu cenário, o estoque dura ${dias(dura)}. ${comprar ? `Compre em até ${dias(comprar)}.` : 'A compra precisa sair hoje.'}`,
  };
}

export function dividirConta(conta: number, pessoas: number) {
  return { conta: reais(conta, true), cada: reais(conta / pessoas, true) };
}

export interface Caso {
  nome: string; pergunta: string; colunas: string[]; linhas: { celulas: string[]; detalhe?: string; alerta?: boolean }[]; texto?: boolean; nota?: string;
  achado: string; proposta: string; decisao: string; arquivos: Record<string, string>; cenario?: number;
}

const notas = [['1039', 'Embalagens Sul', 1840, 1840], ['1040', 'Gráfica Norte', 620, 620], ['1042', 'Embalagens Sul', 2310, 2622], ['1043', 'Transportes Lima', 480, 480]] as const;
const estoque = [['Caneca', 90, 12, 84], ['Garrafa', 140, 18, 36], ['Camiseta', 60, 5, 110]] as const;
const inicial = 50;

export const casos: Caso[] = [
  {
    nome: 'Conferir notas',
    pergunta: 'Quatro notas fiscais chegaram. O agente compara cada uma com o pedido de compra.',
    colunas: ['Nota', 'Pedido', 'Cobrado', 'Diferença'],
    linhas: notas.map(([nota, fornecedor, pedido, cobrado]) => ({ celulas: [nota, reais(pedido), reais(cobrado), cobrado > pedido ? `+${reais(cobrado - pedido)}` : 'Confere'], detalhe: fornecedor, alerta: cobrado > pedido })),
    achado: 'A nota 1042 cobra R$ 312 a mais que o pedido.',
    proposta: 'Segurar o pagamento e pedir a correção ao fornecedor.',
    decisao: 'Pagamento da nota 1042 segurado',
    arquivos: {
      'knowledge/compras.md': 'Nota cobra um Pedido.\nPedido pertence a um Fornecedor.\nFornecedor tem um Contrato.\n\nDiferença: valor cobrado menos\nvalor do pedido.',
      'skills/conferir-notas.md': '1. Leia a nota e o pedido.\n2. Rode conferir.py.\n3. Diferença acima de R$ 50:\n   pare e peça autorização.\n4. Registre o resultado.',
      'conferir.py': 'for nota in notas:\n    pedido = pedidos[nota.pedido]\n    dif = nota.total - pedido.total\n    if dif > 50:\n        pedir_autorizacao(nota, dif)',
      'STATE.md': 'Notas conferidas: 4\nCom diferença: 1\nPróxima ação: decidir a nota 1042',
    },
  },
  {
    nome: 'Cruzar sistemas',
    pergunta: 'O agente junta anúncios, loja e estoque a cada venda e avisa quando algo muda.',
    colunas: ['Produto', 'Anúncio', 'Vendas', 'Estoque', 'Dura'],
    linhas: estoque.map(([produto, anuncio, vendas, pecas]) => ({ celulas: [produto, reais(anuncio), String(vendas), String(pecas), dias(Math.floor(pecas / vendas))], alerta: pecas / vendas < 6 })),
    nota: 'Anúncio e vendas são valores por dia.',
    achado: 'A garrafa acaba em 2 dias, a reposição leva 6 e o anúncio continua gastando R$ 140 por dia.',
    proposta: 'Pausar o anúncio da garrafa e adiantar a compra.',
    decisao: 'Anúncio da garrafa pausado e compra adiantada',
    arquivos: {
      'knowledge/estoque.md': 'Produto tem Estoque e Anúncio.\nVenda reduz o Estoque.\nCompra repõe o Estoque\nem 6 dias.',
      'skills/vigiar-estoque.md': '1. A cada venda, leia a loja,\n   o estoque e os anúncios.\n2. Rode cruzar.py.\n3. Se acabar antes da reposição,\n   avise e proponha uma ação.',
      'cruzar.py': 'for p in produtos:\n    dura = p.estoque / p.vendas_dia\n    if dura < p.reposicao_dias:\n        avisar(p, dura)',
      'STATE.md': 'Produtos acompanhados: 3\nEm risco: garrafa\nPróxima ação: decidir o anúncio',
    },
  },
  {
    nome: 'Pesquisar com fonte',
    pergunta: 'Quem paga a troca do lote com defeito? O agente responde e mostra de onde tirou.',
    colunas: ['O que encontrou', 'Fonte'],
    texto: true,
    linhas: [
      { celulas: ['Defeito de fabricação: troca paga pelo fornecedor em até 30 dias.', 'Contrato, cláusula 8'] },
      { celulas: ['Lote recebido em 03/12/2026, com 40 peças defeituosas.', 'Recebimento, linha 18'] },
      { celulas: ['O aviso ao fornecedor vai por escrito e com fotos.', 'Política de compras, item 4'] },
    ],
    achado: 'O fornecedor paga. O prazo para avisar termina em 02/01/2027.',
    proposta: 'Enviar o aviso por escrito, com as fotos do lote.',
    decisao: 'Aviso enviado ao fornecedor',
    arquivos: {
      'knowledge/fontes.md': 'Contrato vale mais que e-mail.\nDocumento mais novo substitui\no anterior.\nSem fonte, a resposta é\n"não encontrei".',
      'skills/pesquisar.md': '1. Procure nos documentos.\n2. Cite arquivo e trecho.\n3. Se as fontes discordarem,\n   mostre as duas.\n4. Não complete o que faltar.',
      'prazo.py': 'recebido = date(2026, 12, 3)\nprazo = recebido + timedelta(days=30)\nprint(prazo)  # 2027-01-02',
      'STATE.md': 'Pergunta: troca do lote\nFontes citadas: 3\nPróxima ação: avisar o fornecedor',
    },
  },
  {
    nome: 'Prever cenários',
    pergunta: 'Há 120 peças em estoque e a reposição leva 6 dias. Mude as vendas e veja o prazo da compra.',
    colunas: ['Vendas', 'Por dia', 'Estoque dura', 'Comprar em até'],
    cenario: inicial,
    linhas: ([['Caem 20%', -20], ['Seguem iguais', 0], ['Sobem 30%', 30], ['Seu cenário', inicial]] as const).map(([nome, variacao]) => {
      const { vendas, dura, comprar, alerta } = preverEstoque(variacao);
      return { celulas: [nome, vendas, dura, comprar], alerta };
    }),
    achado: preverEstoque(inicial).conclusao,
    proposta: 'Preparar o pedido de compra para esse prazo.',
    decisao: 'Pedido de compra preparado',
    arquivos: {
      'knowledge/previsao.md': 'Venda média: 10 por dia.\nReposição: 6 dias.\n\nPrevisão é um cenário.\nMostre sempre a conta e a\npremissa usada.',
      'skills/prever-compra.md': '1. Leia estoque e venda média.\n2. Calcule três cenários.\n3. Rode prever.py.\n4. Compare com o que aconteceu\n   e corrija a premissa.',
      'prever.py': 'vendas = media * (1 + variacao)\ndura = estoque // vendas\ncomprar_em = max(0, dura - reposicao)',
      'STATE.md': 'Cenários calculados: 4\nEstoque: 120 peças\nPróxima ação: decidir a compra',
    },
  },
];
