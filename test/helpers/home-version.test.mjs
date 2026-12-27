// Regra de vencedora da página inicial, robôs e links de conferência: funções puras de app/models/home-version.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RULE, conclude, evidence, isRobot, previewOf } from '../../app/models/home-version.mjs';

const line = (versao, visitas, inscricoes) => ({ versao, visitas, inscricoes });

// Gerador fixo (mulberry32): a simulação dá sempre o mesmo resultado.
function generator(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Olha o resultado a cada `step` visitas por versão e diz se alguma olhada, em toda a vida do teste, apontou vencedora.
function everWins(random, rates, { visits, step, wins }) {
  const signups = [0, 0];
  for (let n = 1; n <= visits; n++) {
    rates.forEach((rate, i) => { if (random() < rate) signups[i]++; });
    if (n % step === 0) { const winner = wins(line('1', n, signups[0]), line('2', n, signups[1])); if (winner) return winner; }
  }
  return null;
}
const rule = (a, b) => conclude([a, b]).vencedora;

test('olhar todo dia não fabrica vencedora: com páginas iguais o erro fica abaixo de 5% em 100 olhadas', () => {
  const plain = (a, b) => { // Teste comum de 95%, para mostrar o problema que a regra evita.
    const p = (a.inscricoes + b.inscricoes) / (a.visitas + b.visitas), se = Math.sqrt(p * (1 - p) * (1 / a.visitas + 1 / b.visitas));
    return a.visitas >= RULE.visitas && Math.abs(b.inscricoes / b.visitas - a.inscricoes / a.visitas) > 1.96 * se ? '1' : null;
  };
  for (const rate of [0.03, 0.08, 0.2]) {
    const count = wins => { const random = generator(7); let total = 0; for (let i = 0; i < 400; i++) if (everWins(random, [rate, rate], { visits: 5000, step: 50, wins })) total++; return total / 400; };
    assert.ok(count(rule) <= 0.05, `taxa ${rate}: ${count(rule)}`);
    assert.ok(count(plain) > 0.15, `comum ${rate}: ${count(plain)}`);
  }
});

test('diferença real é encontrada e aponta a versão certa', () => {
  const random = generator(11); let right = 0, wrong = 0;
  for (let i = 0; i < 200; i++) { const winner = everWins(random, [0.05, 0.1], { visits: 3000, step: 50, wins: rule }); if (winner === '2') right++; if (winner === '1') wrong++; }
  assert.ok(right >= 190, `acertos ${right}`); assert.equal(wrong, 0);
});

test('sem amostra mínima não há vencedora, por maior que seja a diferença, e o texto diz quanto falta', () => {
  const few = conclude([line('1', 150, 0), line('2', 199, 60)]);
  assert.equal(few.vencedora, null); assert.equal(few.motivo, 'amostra');
  assert.match(few.texto, /^Ainda não dá para saber\. Faltam 50 visitas na versão 1 e 1 visita na versão 2\.$/);
  const signups = conclude([line('1', 400, 2), line('2', 400, 11)]);
  assert.equal(signups.motivo, 'amostra'); assert.match(signups.texto, /Faltam 7 inscrições no total/);
  assert.match(conclude([line('1', 0, 0), line('2', 0, 0)]).texto, /200 visitas na versão 1, 200 visitas na versão 2 e 20 inscrições no total/);
});

test('com amostra, a conclusão vai de "falta" a "vencedora" e empate não promete prazo', () => {
  const unsure = conclude([line('1', 500, 25), line('2', 500, 38)]);
  assert.equal(unsure.motivo, 'diferenca'); assert.equal(unsure.vencedora, null); assert.ok(unsure.faltam > 0);
  assert.match(unsure.texto, /Ainda não dá para saber\. A versão 2 está na frente.*faltam cerca de [\d.]+ visitas/);
  // A estimativa é coerente: com as mesmas taxas e as visitas que faltavam, a regra decide.
  const scale = 1 + unsure.faltam / 1000;
  assert.equal(conclude([line('1', 500 * scale, 25 * scale), line('2', 500 * scale, 38 * scale)]).vencedora, '2');
  const winner = conclude([line('1', 2000, 200), line('2', 2000, 100)]);
  assert.equal(winner.vencedora, '1'); assert.match(winner.texto, /A versão 1 vai melhor: 10,0% das visitas viram inscrição, contra 5,0% da versão 2/);
  const tie = conclude([line('1', 900, 45), line('2', 900, 45)]);
  assert.equal(tie.motivo, 'empate'); assert.equal(tie.faltam, null); assert.match(tie.texto, /Ainda não dá para saber/);
  assert.ok(evidence(line('1', 900, 45), line('2', 900, 45)) < 1);
});

test('visitas muito desiguais bloqueiam a conclusão: a divisão é meio a meio', () => {
  const uneven = conclude([line('1', 3000, 150), line('2', 2000, 300)]);
  assert.equal(uneven.vencedora, null); assert.equal(uneven.motivo, 'desequilibrio'); assert.match(uneven.texto, /Ainda não dá para saber/);
});

test('robôs de busca e de prévia são reconhecidos; navegadores dentro de aplicativos são pessoas', () => {
  for (const robot of ['', undefined, 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; bingbot/2.0)', 'facebookexternalhit/1.1', 'meta-externalagent/1.1', 'WhatsApp/2.23.20.0', 'TelegramBot (like TwitterBot)', 'Twitterbot/1.0', 'LinkedInBot/1.0', 'Slackbot-LinkExpanding 1.0', 'Mozilla/5.0 SkypeUriPreview', 'Mozilla/5.0 (compatible; Yahoo! Slurp)', 'Baiduspider/2.0', 'Mozilla/5.0 (compatible; Google-InspectionTool/1.0)', 'Mozilla/5.0 HeadlessChrome/120']) assert.equal(isRobot(robot), true, robot);
  for (const person of ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Instagram 300.0', 'Mozilla/5.0 (iPhone) [LinkedInApp]/9.1', 'Mozilla/5.0 (iPhone) [Pinterest/iOS]', 'Mozilla/5.0 (Linux; Android 13; CUBOT P80) Chrome/120 Mobile Safari/537.36']) assert.equal(isRobot(person), false, person);
});

test('conferência só com versao=1 ou versao=2', () => {
  assert.equal(previewOf('?versao=2&utm_source=x'), '2'); assert.equal(previewOf('?versao=1'), '1');
  for (const other of ['', '?versao=3', '?versao=', '?versao=ambas', '?Versao=2']) assert.equal(previewOf(other), null);
});
