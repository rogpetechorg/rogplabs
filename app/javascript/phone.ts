// Telefone internacional: máscara do país escolhido e país reconhecido quando a pessoa digita ou cola +código.
// A biblioteca só é baixada quando alguém entra no campo. Até lá, vale a conferência por quantidade de dígitos.
import type { CountryCode } from 'libphonenumber-js/min';
type Lib = typeof import('libphonenumber-js/min');

let lib: Lib | undefined;
let loading: Promise<Lib> | undefined;
const load = () => (loading ??= import('libphonenumber-js/min').then((m) => (lib = m)));
const digitsOf = (text: string) => text.replace(/\D/g, '');

const parts = (input: HTMLInputElement) => {
  const box = input.closest<HTMLElement>('[data-telefone]') as HTMLElement;
  return { country: box.querySelector('select') as HTMLSelectElement, face: box.querySelector('[data-telefone-pais]') as HTMLElement };
};

/** Número em E.164 para enviar ao servidor. Vazio quando o campo está vazio. */
export function phoneValue(input: HTMLInputElement) {
  const text = input.value.trim();
  if (!text) return '';
  const { country } = parts(input);
  const parsed = lib?.parsePhoneNumberFromString(text, country.value as CountryCode);
  if (parsed) return parsed.number as string;
  return text.startsWith('+') ? `+${digitsOf(text)}` : `+${country.selectedOptions[0].dataset.ddi}${digitsOf(text)}`;
}

function setup(input: HTMLInputElement) {
  const { country, face } = parts(input);
  let before = digitsOf(input.value);

  const showCountry = () => {
    const { bandeira, ddi } = country.selectedOptions[0].dataset;
    face.textContent = `${bandeira} +${ddi}`;
    input.placeholder = country.value === 'BR' ? '(21) 99999-9999' : 'Número com código de área';
  };
  const validate = () => {
    const text = input.value.trim(), total = digitsOf(text).length;
    const ok = !text || (lib ? Boolean(lib.parsePhoneNumberFromString(text, country.value as CountryCode)?.isPossible()) && !(country.value === 'BR' && !text.startsWith('+') && total < 10) : total >= 8 && total <= 15);
    input.setCustomValidity(ok ? '' : 'Confira o número.');
  };

  // `erasing`: apagar um parêntese ou traço da máscara apaga também o dígito ao lado, senão o cursor não anda.
  function format(erasing = false) {
    if (!lib) return validate();
    const caret = input.selectionStart ?? input.value.length;
    let text = input.value, left = digitsOf(text.slice(0, caret)).length, digits = digitsOf(text);
    if (erasing && digits && digits === before && left) { digits = digits.slice(0, left - 1) + digits.slice(left); left--; text = (text.startsWith('+') ? '+' : '') + digits; }
    if (text.startsWith('00')) { text = `+${digits.slice(2)}`; left = Math.max(0, left - 2); }
    else if (country.value === 'BR' && /^55\d{10,}$/.test(digits)) text = `+${digits}`;
    const international = text.trimStart().startsWith('+');
    const known = international ? lib.parsePhoneNumberFromString(text) : undefined;

    let shown: string;
    if (known?.country && known.isValid()) {
      // Número completo com código do país: a bandeira assume o código e o campo fica com o número local.
      country.value = known.country; showCountry();
      shown = known.formatNational();
      left = digitsOf(shown).length;
    } else {
      let clean = digitsOf(text);
      const context = international ? undefined : (country.value as CountryCode);
      while (clean.length > 8 && lib.validatePhoneNumberLength((international ? '+' : '') + clean, context) === 'TOO_LONG') clean = clean.slice(0, -1);
      shown = new lib.AsYouType(context).input((international ? '+' : '') + clean);
    }
    const atEnd = left >= digitsOf(shown).length;
    input.value = shown;
    let position = shown.length;
    if (!atEnd) { position = 0; for (let seen = 0; position < shown.length && seen < left; position++) if (/\d/.test(shown[position])) seen++; }
    if (document.activeElement === input) input.setSelectionRange(position, position);
    before = digitsOf(shown);
    validate();
  }

  const wake = () => { if (!lib) load().then(() => { if (input.value) format(); }).catch(() => { loading = undefined; }); };
  input.addEventListener('focus', wake);
  country.addEventListener('focus', wake);
  input.addEventListener('input', (event) => { wake(); format((event as InputEvent).inputType?.startsWith('delete')); });
  country.addEventListener('change', () => { showCountry(); if (!input.value.startsWith('+')) format(); else validate(); });
  input.form?.addEventListener('reset', () => setTimeout(() => { before = ''; showCountry(); validate(); }));
  showCountry(); validate();
}

document.querySelectorAll<HTMLInputElement>('[data-telefone] input').forEach(setup);
