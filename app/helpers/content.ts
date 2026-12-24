export const labsYouTubeUrl = 'https://www.youtube.com/@rogpLabs';

// WhatsApp comercial, para conversa iniciada pela pessoa. A confirmação da fila usa WHATSAPP_NUMERO (Chatwoot), que é outro número.
export const labsWhatsappNumber = '5511994611588';

export function whatsappUrl(assunto: string) {
  return `https://wa.me/${labsWhatsappNumber}?text=${encodeURIComponent(`Olá! Vim pelo site do rogpLabs. Assunto: ${assunto}.`)}`;
}

export const recommendationLabels = {
  adotar: 'Adotar',
  testar: 'Testar',
  acompanhar: 'Acompanhar',
  evitar: 'Evitar por enquanto',
} as const;

export type Recommendation = keyof typeof recommendationLabels;

export function formatDate(date: Date, style: 'short' | 'long' = 'long') {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    day: '2-digit',
    month: style === 'short' ? 'short' : 'long',
    year: 'numeric',
  }).format(date);
}

export function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}
