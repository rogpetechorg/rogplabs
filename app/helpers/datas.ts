// Datas do calendário (AAAA-MM-DD) por extenso. Sempre em UTC: passar pelo fuso do navegador mostraria outro dia.
const escreve = (opcoes: Intl.DateTimeFormatOptions) => {
  const formato = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...opcoes });
  return (dia: string) => formato.format(new Date(`${dia}T00:00:00Z`));
};
export const diaLongo = escreve({ day: 'numeric', month: 'long', year: 'numeric' });
export const diaMedio = escreve({ day: 'numeric', month: 'long' });
const curto = escreve({ day: 'numeric', month: 'short' });
export const diaCurto = (dia: string) => curto(dia).replace(' de ', ' ').replace('.', '');
export const hojeEmBrasilia = (agora = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
export const diasAte = (dia: string, hoje = hojeEmBrasilia()) => Math.round((Date.parse(dia) - Date.parse(hoje)) / 86400000);
