// Área do membro: trilho com aulas e recursos, player, abas (Aula, Prompts, Arquivos) e progresso por navegador.
import { wireCopy } from './checkout';

interface Aula { titulo: string; video: string; duracao?: string; resumo?: string }
interface Prompt { titulo: string; uso?: string; texto: string }
interface Arquivo { titulo: string; url: string }
export interface Recurso {
  id: string; titulo: string; tipo: string; tipoLabel?: string; desde: string; inicio?: string | null;
  conteudo: { aulas: Aula[]; prompts: Prompt[]; arquivos: Arquivo[] } | null;
}
type Aba = 'aula' | 'prompts' | 'arquivos';

const PROGRESS_KEY = 'rogplabs_aulas_concluidas';
const readProgress = (): Record<string, string[]> => { try { return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}'); } catch { return {}; } };
const writeProgress = (value: Record<string, string[]>) => { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(value)); } catch { /* Sem armazenamento, o progresso vale até recarregar. */ } };

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag); node.textContent = text; if (className) node.className = className; return node;
}
const date = (value: string) => new Date(value).toLocaleDateString('pt-BR');

export function mountMember(root: HTMLElement, recursos: Recurso[]) {
  const q = <T extends HTMLElement>(selector: string): T => {
    const found = root.querySelector<T>(selector);
    if (!found) throw new Error(`Área do membro sem ${selector}`);
    return found;
  };
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const progress = readProgress();
  let recurso = recursos[0];
  let aula = 0;

  const conteudo = () => recurso.conteudo ?? { aulas: [], prompts: [], arquivos: [] };
  const done = () => new Set(progress[recurso.id] ?? []);

  function railButton(label: string, meta: string, current: boolean, onClick: () => void) {
    const item = element('li'); const button = element('button', label, 'trilho-item'); button.type = 'button';
    if (meta) button.append(element('span', meta, 'meta-line'));
    if (current) button.setAttribute('aria-current', 'true');
    button.addEventListener('click', onClick); item.append(button); return item;
  }

  function renderRail() {
    const { aulas } = conteudo(); const concluded = done();
    const count = aulas.filter((item) => concluded.has(item.video)).length;
    q('[data-trilho-aulas]').hidden = !aulas.length;
    const bar = q<HTMLProgressElement>('progress'); bar.max = Math.max(aulas.length, 1); bar.value = count;
    q('[data-progresso]').textContent = `${count} de ${aulas.length} ${aulas.length === 1 ? 'concluída' : 'concluídas'} neste navegador`;
    q('[data-aulas]').replaceChildren(...aulas.map((item, index) => railButton(
      item.titulo, [String(index + 1).padStart(2, '0'), item.duracao, concluded.has(item.video) ? 'concluída' : ''].filter(Boolean).join(' · '),
      index === aula, () => openLesson(index, true),
    )));
    q('[data-recursos]').replaceChildren(...recursos.map((item) => railButton(item.titulo, item.tipoLabel ?? item.tipo, item === recurso, () => openResource(item, true))));
  }

  function selectTab(name: Aba, focus = false) {
    for (const tab of tabs) {
      const on = tab.dataset.aba === name;
      tab.setAttribute('aria-selected', String(on)); tab.tabIndex = on ? 0 : -1;
      q(`#painel-${tab.dataset.aba}`).hidden = !on;
      if (on && focus) tab.focus();
    }
  }

  // O player só carrega o YouTube depois do clique.
  function play() {
    const item = conteudo().aulas[aula];
    const frame = element('iframe', '', 'aula-frame');
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.video)}?autoplay=1&rel=0`;
    frame.title = item.titulo; frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    q('[data-player]').replaceChildren(frame);
  }

  function openLesson(index: number, focus = false) {
    const { aulas } = conteudo(); const item = aulas[index];
    q('[data-player]').hidden = !item;
    if (!item) return renderRail();
    aula = index;
    const cover = element('div', '', 'aula-capa');
    const button = element('button', 'Assistir', 'button button-primary'); button.type = 'button';
    button.setAttribute('aria-label', `Assistir: ${item.titulo}`); button.addEventListener('click', play);
    cover.append(element('p', item.titulo), button);
    q('[data-player]').replaceChildren(cover);
    q('[data-aula-titulo]').textContent = item.titulo;
    q('[data-aula-resumo]').textContent = item.resumo ?? '';
    q('[data-concluir]').textContent = done().has(item.video) ? 'Desmarcar aula concluída' : 'Marcar aula como concluída';
    q('[data-proxima]').hidden = index >= aulas.length - 1;
    selectTab('aula'); renderRail();
    if (focus) button.focus();
  }

  function renderPrompts(prompts: Prompt[]) {
    q('.prompt-list').replaceChildren(...prompts.map((item, index) => {
      const box = element('div', '', 'prompt-item'); const head = element('div', '', 'prompt-head');
      const copy = element('button', 'Copiar', 'button button-secondary'); copy.type = 'button';
      copy.dataset.copy = `#prompt-${index}`; copy.setAttribute('aria-label', `Copiar o prompt ${item.titulo}`);
      const pre = element('pre', item.texto); pre.id = `prompt-${index}`; pre.tabIndex = 0;
      head.append(element('h3', item.titulo), copy); box.append(head);
      if (item.uso) box.append(element('p', item.uso, 'prompt-uso'));
      box.append(pre); return box;
    }));
    wireCopy(root);
  }

  function renderFiles(files: Arquivo[]) {
    q('.arquivo-list').replaceChildren(...files.map((file) => {
      const item = element('li'); const link = element('a', 'Baixar', 'text-link');
      link.href = file.url; link.download = ''; link.setAttribute('aria-label', `Baixar ${file.titulo}`);
      item.append(element('span', file.titulo), link); return item;
    }));
  }

  function openResource(next: Recurso, focus = false) {
    recurso = next; aula = 0;
    const { aulas, prompts, arquivos } = conteudo();
    q('[data-meta]').textContent = `${recurso.tipoLabel ?? recurso.tipo} · liberado em ${date(recurso.desde)}`;
    q('[data-titulo]').textContent = recurso.titulo;
    const preparo = q('[data-preparo]'); preparo.hidden = Boolean(recurso.conteudo);
    preparo.textContent = recurso.inicio
      ? `Pré-venda: a primeira aula é liberada aqui em ${date(`${recurso.inicio}T12:00:00-03:00`)}. Avisamos por e-mail.`
      : 'O conteúdo está em preparação. Avisamos por e-mail quando abrir.';
    const counts: Record<Aba, number> = { aula: aulas.length, prompts: prompts.length, arquivos: arquivos.length };
    for (const tab of tabs) {
      const name = tab.dataset.aba as Aba; tab.hidden = !counts[name];
      if (name !== 'aula') tab.textContent = `${name === 'prompts' ? 'Prompts' : 'Arquivos'} ${counts[name]}`;
    }
    const first = (Object.keys(counts) as Aba[]).find((name) => counts[name]);
    q('[data-conteudo]').hidden = !first;
    q('.membro-atalhos').hidden = aulas.length < 2;
    renderPrompts(prompts); renderFiles(arquivos); openLesson(0);
    if (first) selectTab(first);
    if (focus) q('[data-titulo]').focus();
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => selectTab(tab.dataset.aba as Aba));
    tab.addEventListener('keydown', (event) => {
      const shown = tabs.filter((item) => !item.hidden); const index = shown.indexOf(tab);
      const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: shown.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault(); selectTab(shown[(next + shown.length) % shown.length].dataset.aba as Aba, true);
    });
  });
  q('[data-concluir]').addEventListener('click', () => {
    const { aulas } = conteudo(); const { video } = aulas[aula]; const concluded = done();
    if (!concluded.delete(video)) concluded.add(video);
    progress[recurso.id] = [...concluded]; writeProgress(progress);
    q('[data-concluir]').textContent = concluded.has(video) ? 'Desmarcar aula concluída' : 'Marcar aula como concluída';
    renderRail();
  });
  q('[data-proxima]').addEventListener('click', () => openLesson(aula + 1, true));
  // J e K só valem com o foco dentro da área do membro, para não disputar com leitores de tela.
  root.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = { j: 1, k: -1 }[event.key.toLowerCase()]; if (!step) return;
    if (conteudo().aulas[aula + step]) { event.preventDefault(); openLesson(aula + step, true); }
  });

  openResource(recurso);
}
