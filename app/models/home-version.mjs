// Página inicial em duas versões, chamadas só de 1 e 2: quem é robô, o que é conferência e a regra que aponta a melhor.
export const VERSIONS = ['1', '2'];
export const BOTH = 'ambas';
export const isVersion = value => VERSIONS.includes(value);
export const isChoice = value => value === BOTH || isVersion(value);

// Busca, prévia de link e navegador automatizado. "CUBOT" é marca de celular; "WhatsApp/" no início é a prévia, não a pessoa.
const ROBOT = /(?<!cu)bot|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|meta-external|^whatsapp\/|google-|googleother|mediapartners|lighthouse|headless|embedly|iframely|vkshare|ia_archiver/i;
export const isRobot = userAgent => !userAgent || ROBOT.test(userAgent);

// /?versao=1 ou /?versao=2 mostra a versão para conferência. Aceita a consulta como texto ou URLSearchParams.
export function previewOf(search) {
  const value = new URLSearchParams(search).get('versao');
  return isVersion(value) ? value : null;
}

// Regra da vencedora (explicada em docs/medicao.md). Mudar um número aqui exige rodar as simulações do teste.
export const RULE = {
  visitas: 200,         // mínimo por versão
  inscricoes: 20,       // mínimo somando as duas
  certeza: 20,          // evidência exigida: no máximo 1 erro em 20 (5%), valendo para quantas olhadas houver
  escala: 0.03,         // diferença de taxa que a regra procura melhor: 3 pontos percentuais
  desequilibrio: 4,     // desvios-padrão de diferença nas visitas que indicam contagem torta
  teto: 100000,         // acima deste total estimado de visitas, é empate na prática
};

const rate = ({ visitas, inscricoes }) => visitas ? Math.min(inscricoes / visitas, 1) : 0;

// Razão de verossimilhança com mistura normal (mSPRT). Diferente do teste comum, continua válida olhando todo dia:
// com páginas iguais, a chance de passar de 20 em qualquer momento do teste é de no máximo 1 em 20.
export function evidence(a, b) {
  const pooled = (rate(a) * a.visitas + rate(b) * b.visitas) / (a.visitas + b.visitas);
  const variance = pooled * (1 - pooled) * (1 / a.visitas + 1 / b.visitas);
  if (!(variance > 0)) return 0;
  const scale = RULE.escala ** 2, difference = rate(b) - rate(a);
  return Math.sqrt(variance / (variance + scale)) * Math.exp(scale * difference ** 2 / (2 * variance * (variance + scale)));
}

// Visitas que ainda faltam, no total, se as taxas de hoje se mantiverem. null: a diferença é pequena demais.
function visitsLeft(a, b) {
  const total = a.visitas + b.visitas;
  const grown = (line, factor) => ({ visitas: line.visitas * factor, inscricoes: rate(line) * line.visitas * factor });
  for (let factor = 1.05; total * factor <= RULE.teto; factor *= 1.05) {
    if (evidence(grown(a, factor), grown(b, factor)) >= RULE.certeza) return Math.ceil(total * (factor - 1) / 10) * 10;
  }
  return null;
}

const number = value => value.toLocaleString('pt-BR');
const percent = value => `${(value * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const count = (value, one, many) => `${number(value)} ${value === 1 ? one : many}`;
const list = items => items.length > 1 ? `${items.slice(0, -1).join(', ')} e ${items.at(-1)}` : items[0];

// Recebe as linhas das duas versões e devolve { vencedora, motivo, faltam, texto }.
export function conclude([a, b]) {
  const unsure = (motivo, texto, faltam = null) => ({ vencedora: null, motivo, faltam, texto: `Ainda não dá para saber. ${texto}` });
  const missing = [
    ...[a, b].filter(line => line.visitas < RULE.visitas).map(line => `${count(RULE.visitas - line.visitas, 'visita', 'visitas')} na versão ${line.versao}`),
    ...(a.inscricoes + b.inscricoes < RULE.inscricoes ? [`${count(RULE.inscricoes - a.inscricoes - b.inscricoes, 'inscrição', 'inscrições')} no total`] : []),
  ];
  if (missing.length) return unsure('amostra', `Faltam ${list(missing)}.`);
  if (Math.abs(a.visitas - b.visitas) > RULE.desequilibrio * Math.sqrt(a.visitas + b.visitas)) {
    return unsure('desequilibrio', 'Uma versão tem visitas demais em relação à outra, e a divisão é meio a meio. Confira se o aviso de medição aparece igual nas duas páginas.');
  }
  const [best, other] = rate(a) >= rate(b) ? [a, b] : [b, a];
  if (evidence(a, b) >= RULE.certeza) {
    return { vencedora: best.versao, motivo: 'vencedora', faltam: 0, texto: `A versão ${best.versao} vai melhor: ${percent(rate(best))} das visitas viram inscrição, contra ${percent(rate(other))} da versão ${other.versao}.` };
  }
  const left = visitsLeft(a, b);
  if (left === null) return unsure('empate', 'As duas estão quase iguais. Se continuar assim, escolha a que você preferir.');
  return unsure('diferenca', `A versão ${best.versao} está na frente, mas pode ser acaso. Se a diferença continuar igual, faltam cerca de ${number(left)} visitas.`, left);
}
