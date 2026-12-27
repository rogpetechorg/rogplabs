// Filtro por botões (radar e recursos). A barra diz o parâmetro da URL em data-filter-bar; cada item, o valor em data-filter-item.
export function mountFilters(bar: HTMLElement) {
  const param = bar.dataset.filterBar || 'filtro';
  const buttons = [...bar.querySelectorAll<HTMLButtonElement>('[data-filter]')];
  const items = [...document.querySelectorAll<HTMLElement>('[data-filter-item]')];
  // Pontos de mapa ligados à lista: ficam apagados, sem sair do lugar.
  const marks = [...document.querySelectorAll<SVGElement>('[data-filter-mark]')];
  const status = document.querySelector<HTMLElement>('[data-filter-status]');
  const known = new Set(buttons.map((button) => button.dataset.filter));

  function apply(filter: string, updateUrl = true) {
    const selected = known.has(filter) ? filter : 'todos';
    let visible = 0;
    for (const button of buttons) {
      const active = button.dataset.filter === selected;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    for (const item of items) {
      item.hidden = selected !== 'todos' && item.dataset.filterItem !== selected;
      if (!item.hidden) visible += 1;
    }
    for (const mark of marks) mark.toggleAttribute('data-fora', selected !== 'todos' && mark.dataset.filterMark !== selected);
    if (status) status.textContent = `${visible} ${visible === 1 ? 'item exibido' : 'itens exibidos'}`;
    if (!updateUrl) return;
    const url = new URL(window.location.href);
    if (selected === 'todos') url.searchParams.delete(param);
    else url.searchParams.set(param, selected);
    window.history.replaceState({}, '', url);
  }

  for (const button of buttons) button.addEventListener('click', () => apply(button.dataset.filter ?? 'todos'));
  apply(new URLSearchParams(window.location.search).get(param) ?? 'todos', false);
}
