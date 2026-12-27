// Erros de formulário na página: liga :user-invalid ao aria-invalid e à mensagem do campo, só depois da interação.
type Campo = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const isCampo = (el: EventTarget | null): el is Campo => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;

export function bridgeValidity(form: HTMLFormElement) {
  const announcer = document.createElement('div');
  announcer.className = 'sr-only'; announcer.setAttribute('aria-live', 'polite'); form.append(announcer);
  const describe = (el: Campo, shown: boolean) => {
    const id = el.dataset.error; if (!id) return;
    const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter((x) => x && x !== id);
    if (shown) ids.push(id);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' ')); else el.removeAttribute('aria-describedby');
  };
  let timer = 0;
  const sync = (el: EventTarget | null, announce = false) => {
    if (!isCampo(el) || !form.contains(el)) return;
    const invalid = el.matches(':user-invalid');
    el.setAttribute('aria-invalid', String(invalid));
    describe(el, invalid);
    if (invalid && announce && el.dataset.error) {
      const text = document.getElementById(el.dataset.error)?.textContent ?? '';
      clearTimeout(timer); announcer.textContent = '';
      timer = window.setTimeout(() => { announcer.textContent = text; }, 500);
    }
  };
  const fields = () => [...form.elements].filter(isCampo);
  fields().forEach((el) => { sync(el); });
  form.addEventListener('blur', (e) => sync(e.target, true), true);
  form.addEventListener('change', (e) => sync(e.target, true), true);
  form.addEventListener('input', (e) => { if ((e.target as Element).hasAttribute('aria-invalid')) sync(e.target); });
  form.addEventListener('invalid', (e) => sync(e.target), true);

  // Confere tudo no envio. Com erro, mostra as mensagens e leva o foco ao primeiro campo.
  return () => {
    if (form.checkValidity()) return true;
    fields().forEach((el) => { sync(el); });
    form.querySelector<HTMLElement>(':is(input, select, textarea):invalid')?.focus();
    return false;
  };
}
