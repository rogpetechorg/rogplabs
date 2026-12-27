// Capturas reais do laboratório (public/capturas/*.webp, 1600×900): saídas de comando, arquivos e telas deste repositório.
// Nada aqui é ilustração gerada. Quando uma aula for gravada, troque a captura pelo quadro da aula.
import type { Produto } from './catalog';

export interface Captura { src: string; alt: string; legenda: string }

const captura = (arquivo: string, alt: string, legenda: string): Captura => ({ src: `/capturas/${arquivo}.webp`, alt, legenda });

const capturas = {
  portao: captura('portao-local', 'Saída do portão local: testes, lint, tipos e segurança aprovados.', 'Captura real: portão local do rogpLabs, 23/12/2026'),
  checkpoint: captura('checkpoint', 'Arquivo de checkpoint com etapa, verificação e próxima ação.', 'Captura real: checkpoint de uma sessão de agente neste repositório'),
  permissoes: captura('permissoes', 'Código com as permissões e os papéis da administração.', 'Captura real: app/models/role.mjs'),
  decisao: captura('decisao', 'Quadro do radar com o estado, o resumo e a data de revisão de cada decisão.', 'Captura real: decisões publicadas no radar'),
  rotas: captura('rotas', 'Código das rotas administrativas com a permissão que cada uma exige.', 'Captura real: config/routes.mjs'),
  exemploDevs: captura('exemplo-devs', 'Exemplo do curso: a mudança proposta pelo agente e o teste que passou.', 'Tela do exemplo na página do curso'),
  exemploNegocios: captura('exemplo-negocios', 'Exemplo do curso: notas fiscais fictícias comparadas com o pedido de compra.', 'Tela do exemplo na página do curso, com dados fictícios'),
  exemploConta: captura('exemplo-programacao', 'Exemplo do curso: conta dividida por um programa pequeno.', 'Tela do exemplo na página do curso'),
  roteiro: captura('roteiro', 'Roteiro usado para passar uma tarefa de um agente para outro.', 'Captura real: roteiro de passagem de sessão'),
};

const porRadar: Record<string, Captura> = {
  'coding-com-gates': capturas.portao,
  'agentes-memoria-verificavel': capturas.checkpoint,
  'mcp-menor-acesso': capturas.permissoes,
  'interfaces-que-explicam-ia': capturas.decisao,
  'browser-automation-supervisionada': capturas.rotas,
};

const porProduto: Record<string, Captura> = {
  'curso-ia-para-devs': capturas.exemploDevs,
  'curso-ia-para-negocios': capturas.exemploNegocios,
  'curso-programacao-com-ia': capturas.exemploConta,
  'kit-prompts-operacionais': capturas.roteiro,
  'arquitetura-de-agentes': capturas.rotas,
};

export const capturaDoRadar = (slug: string): Captura | null => porRadar[slug] ?? null;

/** Captura do produto: a própria, ou a do experimento de origem. Produto novo sem origem fica sem imagem. */
export function capturaDoProduto(produto: Pick<Produto, 'id'> & { radar?: string[] }): Captura | null {
  return porProduto[produto.id] ?? porRadar[produto.radar?.[0] ?? ''] ?? null;
}
