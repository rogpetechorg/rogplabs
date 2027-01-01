// Produto: aula, curso, kit, pack ou arquitetura vendido em /recursos.
// Este arquivo é a fonte única do formato. Exemplo completo em db/seeds/produtos.json; referência em docs/produtos.md.
import { mkdir, readdir, rm, stat, writeFile, rename } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { SLUG } from '../../lib/store.mjs';
import { HttpError } from '../../lib/http/respond.mjs';
import { dayOf } from './withdrawal.mjs';

export const TYPES = { aula: 'Aula', curso: 'Curso', kit: 'Kit de prompts', pack: 'Pack de skills', arquitetura: 'Arquitetura' };
export const STATES = ['rascunho', 'publicado', 'arquivado'];
export const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const FIELDS = ['id', 'tipo', 'titulo', 'resumo', 'descricao', 'preco', 'estado', 'ordem', 'radar', 'entregaveis', 'conteudo', 'prevenda', 'teste', 'confirmarAdiamento'];
// Teto do produto de teste da equipe (`teste: true`), em centavos. Ele também não pode ser gratuito.
const TEST_MAX = 1000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const str = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const list = (value, max, each) => Array.isArray(value) ? value.slice(0, max).map(each) : [];

// Valida e normaliza a entrada. Devolve { product, errors }; campos desconhecidos viram erro para o agente corrigir.
export function validate(input) {
  const errors = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { errors: { produto: 'Envie um objeto JSON' } };
  for (const key of Object.keys(input)) if (!FIELDS.includes(key) && !['versao', 'criadoEm', 'atualizadoEm', 'publicadoEm', 'ultimoInicio'].includes(key)) errors[key] = 'Campo desconhecido';
  const product = {
    id: str(input.id, 80),
    tipo: input.tipo,
    titulo: str(input.titulo, 140),
    resumo: str(input.resumo, 400),
    descricao: str(input.descricao, 20000),
    preco: input.preco,
    estado: input.estado ?? 'rascunho',
    ordem: input.ordem ?? 100,
    radar: list(input.radar, 10, slug => str(slug, 80)),
    entregaveis: list(input.entregaveis, 20, line => str(line, 160)).filter(Boolean),
    // Pré-venda: vende antes do conteúdo existir. `inicio` é a data em que a primeira aula sai.
    prevenda: input.prevenda ? { inicio: str(input.prevenda.inicio, 10) } : null,
    conteudo: {
      aulas: list(input.conteudo?.aulas, 100, a => ({ titulo: str(a?.titulo, 160), video: str(a?.video, 20), duracao: str(a?.duracao, 20), resumo: str(a?.resumo, 600) })),
      prompts: list(input.conteudo?.prompts, 200, p => ({ titulo: str(p?.titulo, 160), uso: str(p?.uso, 600), texto: typeof p?.texto === 'string' ? p.texto.slice(0, 20000) : '' })),
      arquivos: list(input.conteudo?.arquivos, 100, f => ({ titulo: str(f?.titulo, 160), arquivo: str(f?.arquivo, 120) })),
    },
  };
  if (input.teste !== undefined && typeof input.teste !== 'boolean') errors.teste = 'Use true ou false';
  if (input.teste === true) product.teste = true;
  if (!SLUG.test(product.id)) errors.id = 'Use letras minúsculas, números e hífens (2 a 80), como "kit-prompts-operacionais"';
  if (!Object.hasOwn(TYPES, product.tipo)) errors.tipo = `Use um de: ${Object.keys(TYPES).join(', ')}`;
  if (product.titulo.length < 3) errors.titulo = 'Informe um título';
  if (product.resumo.length < 10) errors.resumo = 'Informe um resumo de pelo menos 10 caracteres';
  if (!Number.isSafeInteger(product.preco) || product.preco < 0 || (product.preco > 0 && product.preco < 500) || product.preco > 10000000) errors.preco = 'Preço em centavos: 0 (gratuito) ou de 500 a 10000000';
  else if (product.teste && (!product.preco || product.preco > TEST_MAX)) errors.preco = `Produto de teste custa de 500 a ${TEST_MAX} centavos`;
  if (!STATES.includes(product.estado)) errors.estado = `Use um de: ${STATES.join(', ')}`;
  if (!Number.isSafeInteger(product.ordem)) errors.ordem = 'Número inteiro (menor aparece antes)';
  if (product.prevenda?.inicio && (!DATE.test(product.prevenda.inicio) || Number.isNaN(Date.parse(product.prevenda.inicio)))) errors['prevenda.inicio'] = 'Data no formato AAAA-MM-DD';
  // Vale só para este envio e só para a data escrita nele. Não fica no produto.
  if (input.confirmarAdiamento !== undefined) {
    if (!product.prevenda?.inicio || input.confirmarAdiamento !== product.prevenda.inicio) errors.confirmarAdiamento = 'Repita a data de prevenda.inicio, no formato AAAA-MM-DD';
    else product.confirmarAdiamento = input.confirmarAdiamento;
  }
  if (product.radar.some(slug => !SLUG.test(slug))) errors.radar = 'Lista de slugs do radar, como "coding-com-gates"';
  product.conteudo.aulas.forEach((a, i) => { if (!a.titulo || !YOUTUBE_ID.test(a.video)) errors[`conteudo.aulas[${i}]`] = 'Cada aula precisa de titulo e video (ID de 11 caracteres do YouTube, não listado)'; });
  product.conteudo.prompts.forEach((p, i) => { if (!p.titulo || !p.texto) errors[`conteudo.prompts[${i}]`] = 'Cada prompt precisa de titulo e texto'; });
  product.conteudo.arquivos.forEach((f, i) => { if (!f.titulo || !FILE_NAME.test(f.arquivo)) errors[`conteudo.arquivos[${i}]`] = 'Cada arquivo precisa de titulo e do nome do arquivo enviado (letras, números, ponto, hífen)'; });
  return Object.keys(errors).length ? { errors } : { product };
}

const isEmpty = content => !content.aulas.length && !content.prompts.length && !content.arquivos.length;

// Repositório: produtos em DATA_DIR/products, arquivos protegidos em DATA_DIR/arquivos/<id>/.
export function createProducts({ store, locked, dataDir, showDrafts }) {
  const filesRoot = resolve(dataDir, 'arquivos');
  let cache = null;
  const load = async () => (cache ??= new Map((await store.all('products')).map(p => [p.id, p])));
  const sorted = map => [...map.values()].sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo));

  function filePath(id, name) {
    if (!SLUG.test(id) || !FILE_NAME.test(name)) throw new HttpError(422, 'nome_invalido');
    const target = resolve(filesRoot, id, name);
    if (!target.startsWith(filesRoot + sep)) throw new HttpError(422, 'nome_invalido');
    return target;
  }
  async function storedFiles(id) {
    try { return await readdir(join(filesRoot, id)); } catch { return []; }
  }

  // Turma que já começou e tem compra paga: levar o início para mais tarde, ou recolocar uma data apagada, daria a quem já fez o curso
  // um prazo novo para pedir o dinheiro de volta. Turma nova é produto novo. O adiamento de verdade passa com `confirmarAdiamento`.
  // Devolve { de, para } quando a mudança passou pela confirmação.
  async function checkPostponement(current, inicio, confirmed) {
    const atual = current?.prevenda?.inicio;
    if (!current || !inicio || (atual && inicio <= atual)) return null;
    const paidStarts = [];
    for await (const order of store.records('orders')) {
      if (order.produto === current.id && order.valor > 0 && order.paidAt && order.estado !== 'estornado') paidStarts.push(order.desistencia?.inicio);
    }
    // Data apagada antes de `ultimoInicio` existir: vale a turma mais antiga entre as compras pagas.
    const de = atual || current.ultimoInicio || paidStarts.filter(Boolean).sort()[0];
    if (!paidStarts.length || !de || de > dayOf(Date.now())) return null;
    if (confirmed === inicio) return { de, para: inicio };
    throw new HttpError(422, 'produto_invalido', { campos: { 'prevenda.inicio': `A turma de ${de} já começou e tem compra paga. Turma nova é produto novo: cadastre com outro id. Se esta mesma turma foi adiada, envie também "confirmarAdiamento": "${inicio}" no produto. Quem já pagou ganha prazo novo para desistir, e a confirmação fica na auditoria` } });
  }

  // Confere a entrada contra o que está gravado e monta o registro, sem gravar. Chamar com o produto travado.
  async function prepare({ confirmarAdiamento, ...product }, { keepState, expectedVersion }) {
    const current = (await load()).get(product.id);
    if (keepState && current) product.estado = current.estado;
    if (expectedVersion !== undefined && (current?.versao ?? 0) !== expectedVersion) throw new HttpError(409, 'versao_desatualizada', { versaoAtual: current?.versao ?? 0 });
    if (current && current.estado !== product.estado) throw new HttpError(422, 'produto_invalido', { campos: { estado: `Para mudar de "${current.estado}" para "${product.estado}", use publicar, despublicar ou arquivar` } });
    if (!current && product.estado !== 'rascunho') throw new HttpError(422, 'produto_invalido', { campos: { estado: 'Produto novo entra como rascunho. Publique depois de enviar o conteúdo' } });
    // Quem pagou o valor de teste guarda o acesso por id: o mesmo id nunca pode virar produto de verdade, nem o contrário.
    if (current && Boolean(current.teste) !== Boolean(product.teste)) throw new HttpError(422, 'produto_invalido', { campos: { teste: 'Não muda depois de criado. Use outro id' } });
    const adiamento = await checkPostponement(current, product.prevenda?.inicio, confirmarAdiamento);
    const now = new Date().toISOString();
    // Sem data, guarda a última que valeu: é por ela que se sabe se a turma já tinha começado.
    const ultimoInicio = product.prevenda?.inicio ? undefined : current?.prevenda?.inicio || current?.ultimoInicio;
    const record = { ...product, ...(ultimoInicio && { ultimoInicio }), versao: (current?.versao ?? 0) + 1, criadoEm: current?.criadoEm ?? now, atualizadoEm: now, ...(current?.publicadoEm ? { publicadoEm: current.publicadoEm } : {}) };
    if (record.estado === 'publicado') await api.assertPublishable(record);
    return { record, current, adiamento };
  }
  // Trava vários produtos, sempre na mesma ordem, para duas importações não esperarem uma pela outra.
  const lockAll = ([id, ...rest], task) => id === undefined ? task() : locked(`product:${id}`, () => lockAll(rest, task));

  const api = {
    filePath,
    async list() { return sorted(await load()); },
    async get(id) { return (await load()).get(id) || null; },
    // Visível na loja: publicado, ou rascunho quando a homologação permite.
    // O produto de teste só existe para a equipe: sem `team`, ele responde como um produto que não existe.
    visible: (product, team = false) => Boolean(product) && (!product.teste || team) && (product.estado === 'publicado' || (showDrafts && product.estado === 'rascunho')),
    async catalog() { return (await api.list()).filter(product => api.visible(product)); },
    async tests() { return (await api.list()).filter(product => product.teste && api.visible(product, true)); },
    async files(id) { return storedFiles(id); },

    // Cria ou substitui. Mudança de estado passa por publish(). `versao` evita sobrescrever edição alheia.
    async save(input, { expectedVersion } = {}) {
      const keepState = input && typeof input === 'object' && input.estado === undefined;
      const { product, errors } = validate(input);
      if (errors) throw new HttpError(422, 'produto_invalido', { campos: errors });
      return locked(`product:${product.id}`, async () => {
        const { record, current, adiamento } = await prepare(product, { keepState, expectedVersion });
        await store.save('products', record); (await load()).set(record.id, record);
        return { product: record, created: !current, adiamento };
      });
    },

    // Importação: confere todos os itens antes de gravar o primeiro e grava tudo ou nada. Item existente mantém o estado.
    // Com `simulate`, só confere. Problemas de todos os itens voltam juntos, por id.
    async saveAll(inputs, { simulate = false } = {}) {
      const problems = {}, valid = [];
      inputs.forEach((input, i) => {
        const { product, errors } = validate(input);
        if (errors) problems[input?.id || `#${i}`] = errors; else valid.push(product);
      });
      const ids = [...new Set(valid.map(product => product.id))].sort();
      if (ids.length !== valid.length) problems._ = { id: 'Há ids repetidos no arquivo' };
      const refuse = () => { if (Object.keys(problems).length) throw new HttpError(422, 'importacao_invalida', { produtos: problems }); };
      refuse();
      return lockAll(ids, async () => {
        const plan = [];
        for (const product of valid) {
          try { plan.push(await prepare(product, { keepState: true })); } catch (error) {
            if (!error.extra?.campos) throw error;
            problems[product.id] = error.extra.campos;
          }
        }
        refuse();
        if (!simulate) {
          const written = [];
          try {
            for (const item of plan) { written.push(item); await store.save('products', item.record); }
          } catch (error) {
            // Falha de disco no meio: volta cada item ao que era. A lista em memória ainda não mudou.
            for (const { record, current } of written) await (current ? store.save('products', current) : store.remove('products', record.id)).catch(undo => console.error(undo));
            throw error;
          }
          const map = await load();
          for (const { record } of plan) map.set(record.id, record);
        }
        return plan.map(({ record, current, adiamento }) => ({ product: record, created: !current, adiamento }));
      });
    },

    async assertPublishable(product) {
      const problems = {};
      if (product.prevenda && !product.prevenda.inicio) problems['prevenda.inicio'] = 'Pré-venda só é publicada com a data de início';
      if (isEmpty(product.conteudo) && !product.prevenda) problems.conteudo = 'Adicione ao menos uma aula, prompt ou arquivo antes de publicar';
      const present = new Set(await storedFiles(product.id));
      product.conteudo.arquivos.forEach((f, i) => { if (!present.has(f.arquivo)) problems[`conteudo.arquivos[${i}]`] = `Arquivo "${f.arquivo}" ainda não foi enviado`; });
      if (Object.keys(problems).length) throw new HttpError(422, 'nao_publicavel', { campos: problems });
    },

    async setState(id, estado) {
      if (!STATES.includes(estado)) throw new HttpError(422, 'estado_invalido');
      return locked(`product:${id}`, async () => {
        const map = await load(), current = map.get(id);
        if (!current) throw new HttpError(404, 'nao_encontrado');
        if (current.estado === estado) return current;
        if (estado === 'publicado') await api.assertPublishable(current);
        const now = new Date().toISOString();
        const record = { ...current, estado, versao: current.versao + 1, atualizadoEm: now, ...(estado === 'publicado' ? { publicadoEm: now } : {}) };
        await store.save('products', record); map.set(id, record);
        return record;
      });
    },

    // Só rascunho sem venda pode ser apagado. Produto vendido é arquivado, para o cliente manter o acesso.
    async remove(id, { hasOrders }) {
      return locked(`product:${id}`, async () => {
        const map = await load(), current = map.get(id);
        if (!current) throw new HttpError(404, 'nao_encontrado');
        const archived = current.estado === 'arquivado';
        const motivo = await hasOrders(id) ? `Este produto tem pedidos e não pode ser apagado. ${archived ? 'Ele já está fora da loja, e quem comprou mantém o acesso.' : 'Use arquivar: ele sai da loja e quem comprou mantém o acesso.'}`
          : archived ? 'Produto arquivado não é apagado direto. Use despublicar para voltar a rascunho e depois apague.'
            : current.estado === 'publicado' ? 'Produto publicado não é apagado. Use despublicar antes de apagar, ou arquivar para guardar.' : '';
        if (motivo) throw new HttpError(409, 'use_arquivar', { motivo });
        await store.remove('products', id); map.delete(id);
        await rm(join(filesRoot, id), { recursive: true, force: true });
      });
    },

    async writeFile(id, name, stream, max) {
      if (!(await load()).has(id)) throw new HttpError(404, 'nao_encontrado');
      const target = filePath(id, name), tmp = `${target}.${randomUUID()}.tmp`;
      await mkdir(join(filesRoot, id), { recursive: true, mode: 0o700 });
      let size = 0; const chunks = [];
      for await (const chunk of stream) { size += chunk.length; if (size > max) throw new HttpError(413, 'arquivo_grande', { limite: max }); chunks.push(chunk); }
      await writeFile(tmp, Buffer.concat(chunks), { mode: 0o600 }); await rename(tmp, target);
      return { arquivo: name, bytes: size };
    },
    async deleteFile(id, name) {
      const product = await api.get(id);
      if (product?.estado === 'publicado' && product.conteudo.arquivos.some(f => f.arquivo === name)) throw new HttpError(409, 'arquivo_em_uso');
      await rm(filePath(id, name), { force: true });
    },
    async fileInfo(id, name) { try { const target = filePath(id, name); return { target, size: (await stat(target)).size }; } catch { return null; } },
  };
  return api;
}

// Forma pública (loja): nunca inclui o conteúdo protegido.
export function publicView(product) {
  const { conteudo, ...rest } = product;
  return { id: rest.id, tipo: rest.tipo, tipoLabel: TYPES[rest.tipo], titulo: rest.titulo, resumo: rest.resumo, descricao: rest.descricao, preco: rest.preco, estado: rest.estado, radar: rest.radar, entregaveis: rest.entregaveis, prevenda: rest.prevenda ?? null, ...(rest.teste && { teste: true }), aulas: conteudo.aulas.length, prompts: conteudo.prompts.length, arquivos: conteudo.arquivos.length };
}
