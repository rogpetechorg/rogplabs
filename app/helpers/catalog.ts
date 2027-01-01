// Catálogo da loja nas páginas renderizadas no servidor. Os produtos vêm da administração
// (app/models/product.mjs) via Astro.locals. Em `astro dev`, sem o servidor, usa db/seeds/produtos.json.
import launch from '../../config/lancamento.json';
import seeds from '../../db/seeds/produtos.json';

export type Produto = {
  id: string; tipo: 'aula' | 'curso' | 'kit' | 'pack' | 'arquitetura'; tipoLabel: string; titulo: string; resumo: string; descricao: string;
  preco: number; estado: 'rascunho' | 'publicado' | 'arquivado'; radar: string[]; entregaveis: string[]; prevenda: { inicio: string } | null; teste?: boolean; aulas: number; prompts: number; arquivos: number;
};

const labels: Record<Produto['tipo'], string> = { aula: 'Aula', curso: 'Curso', kit: 'Kit de prompts', pack: 'Pack de skills', arquitetura: 'Arquitetura' };
const fromSeed = (): Produto[] => seeds.produtos.map((p) => ({
  ...p, tipo: p.tipo as Produto['tipo'], tipoLabel: labels[p.tipo as Produto['tipo']], estado: 'rascunho' as const,
  prevenda: 'prevenda' in p ? (p.prevenda as Produto['prevenda']) : null,
  aulas: p.conteudo.aulas.length, prompts: p.conteudo.prompts.length, arquivos: p.conteudo.arquivos.length,
}));

// metodos: formas de pagamento abertas agora. Vazio: a página não pede dados de compra.
export function catalogo(locals: App.Locals) {
  if (!locals.catalogo) return { produtos: fromSeed(), rascunhos: true, metodos: ['pix', 'cartao'], soEquipe: false };
  return { produtos: locals.catalogo, rascunhos: Boolean(locals.rascunhos), metodos: locals.metodos ?? [], soEquipe: locals.vendaPara === 'equipe' };
}

// Os cursos anunciados na home, na ordem do catálogo.
export const cursosDoLancamento = () => fromSeed().filter((p) => launch.prevenda.includes(p.id));

// Data de início da turma (AAAA-MM-DD) como dd/mm/aaaa.
export function formatDia(dia: string) {
  return dia.split('-').reverse().join('/');
}

export function formatPreco(centavos: number) {
  return centavos === 0 ? 'Gratuito' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(centavos / 100);
}
