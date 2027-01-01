// Arquivo de agenda (.ics) com o dia da primeira aula, sem hora: a turma só tem a data.
export function agenda(titulo: string, dia: string) {
  const data = (valor: string) => valor.replaceAll('-', '');
  const seguinte = new Date(Date.parse(dia) + 86400000).toISOString().slice(0, 10);
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//rogpLabs//turmas//PT-BR', 'BEGIN:VEVENT', `UID:${data(dia)}-${encodeURIComponent(titulo)}@rogplabs`,
    `DTSTAMP:${data(dia)}T000000Z`, `DTSTART;VALUE=DATE:${data(dia)}`, `DTEND;VALUE=DATE:${data(seguinte)}`, `SUMMARY:${titulo.replace(/([,;\\])/g, '\\$1')}: primeira aula`,
    'URL:https://rogplabs.rogpe.tech/acesso/', 'END:VEVENT', 'END:VCALENDAR', ''];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(linhas.join('\r\n'))}`;
}
