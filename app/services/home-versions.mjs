// Página inicial em duas versões: qual cada pessoa vê, quem entra na conta e o resumo da administração.
//
// Dois cookies, os dois só com o número da versão:
//   rogplabs_versao   a versão mostrada, para a página não mudar entre visitas.
//   rogplabs_medida   existe só depois do aceite de medição e da visita contada. Quem não tem não entra em conta nenhuma,
//                     então visitas, inscrições e vendas são sempre das mesmas pessoas. Se a pessoa retira o aceite,
//                     public/analytics.js troca o valor para "<n>-pausada".
import { randomInt } from 'node:crypto';
import { HttpError, cookie, readCookie } from '../../lib/http/respond.mjs';
import { BOTH, VERSIONS, conclude, isChoice, isRobot, isVersion, previewOf } from '../models/home-version.mjs';

const SHOWN = 'rogplabs_versao', MEASURED = 'rogplabs_medida';
const MAX_AGE = 30 * 86400;
const RECORD = 'pagina-inicial';

export function createHomeVersions({ config, store, locked, available }) {
  const setCookie = (name, value, options) => cookie(name, value, { maxAge: MAX_AGE, secure: config.secureCookies, ...options });
  const state = async () => await store.get('counters', RECORD) ?? { id: RECORD, usar: BOTH, visitas: { 1: 0, 2: 0 } };
  const onAir = ({ usar }) => available.includes('2') ? usar : '1';
  const measured = req => VERSIONS.find(version => [version, `${version}-pausada`].includes(readCookie(req, MEASURED)));
  const shown = req => { const value = readCookie(req, SHOWN); return isVersion(value) ? value : measured(req); };

  // Pedido feito de uma página aberta para conferência (/?versao=N).
  function fromPreview(req) {
    try { return previewOf(new URL(req.headers.referer).search) !== null; } catch { return false; }
  }
  // A comparação só vale enquanto o público está dividido. Com uma versão só no ar, nada entra na conta.
  const counting = async req => !isRobot(req.headers['user-agent']) && !fromPreview(req) && onAir(await state()) === BOTH;

  async function summary() {
    const current = await state();
    const [entries, orders] = [await store.all('waitlist'), await store.all('orders')];
    const versoes = VERSIONS.map(versao => {
      const mine = entries.filter(entry => entry.versaoPagina === versao);
      const visitas = current.visitas[versao], inscricoes = mine.length;
      return {
        versao, visitas, inscricoes, taxa: visitas ? inscricoes / visitas : 0, confirmadas: mine.filter(entry => entry.confirmadoEm).length,
        vendas: orders.filter(order => order.versaoPagina === versao && order.estado === 'pago').length,
      };
    });
    const noAr = onAir(current);
    const situacao = !available.includes('2') ? 'A versão 2 ainda não foi publicada. Todo mundo vê a versão 1 e a contagem está parada.'
      : noAr === BOTH ? 'O público está dividido: metade vê a versão 1 e metade vê a versão 2.'
        : `Todo mundo vê a versão ${noAr} e a contagem está parada.`;
    return { usar: current.usar, noAr, disponiveis: available, situacao, versoes, conclusao: conclude(versoes) };
  }

  return {
    summary,

    // Versão desta resposta de GET /. Conferência não grava cookie. Robô entra no mesmo sorteio das pessoas, porque o Google
    // pede para não escolher a página pelo robô; só não recebe cookie nem entra na conta.
    async choose(req, url) {
      const preview = previewOf(url.searchParams);
      if (preview) return { version: available.includes(preview) ? preview : '1', preview: true };
      let current = '1';
      // Sem conseguir ler a escolha, a página inicial continua no ar com a versão 1.
      try { current = onAir(await state()); } catch (error) { console.error(error); }
      if (current !== BOTH) return { version: current };
      const robot = isRobot(req.headers['user-agent']), saved = !robot && shown(req);
      if (saved) return { version: saved };
      const version = VERSIONS[randomInt(VERSIONS.length)];
      return { version, ...(!robot && { setCookie: setCookie(SHOWN, version) }) };
    },

    // Evento landing_view aceito. `fresh` é falso quando o mesmo evento já tinha chegado. Devolve os cookies da resposta.
    async visit(req, { name, path, properties: { version } }, fresh) {
      if (name !== 'landing_view' || path !== '/' || !version || shown(req) !== version || !await counting(req)) return null;
      if (fresh && !measured(req)) {
        await locked(RECORD, async () => {
          const current = await state();
          current.visitas[version] += 1;
          await store.save('counters', current);
        });
      }
      return [setCookie(SHOWN, version), setCookie(MEASURED, version, { httpOnly: false })];
    },

    // Versão a gravar na inscrição ou no pedido. undefined: esta conversão não entra na comparação.
    async converted(req, input) {
      const version = readCookie(req, MEASURED);
      if (!isVersion(version) || shown(req) !== version || input?.atribuicao?.conferencia) return undefined;
      // Medir nunca impede uma inscrição ou uma compra.
      try { return await counting(req) ? version : undefined; } catch (error) { console.error(error); return undefined; }
    },

    // Escolha manual: '1', '2' ou 'ambas'. Vale na próxima página aberta. Devolve a escolha anterior.
    async use(choice) {
      if (!isChoice(choice)) throw new HttpError(422, 'invalid_input', { campos: { usar: 'Use 1, 2 ou ambas' } });
      if (choice !== '1' && !available.includes('2')) throw new HttpError(409, 'versao_indisponivel', { motivo: 'A versão 2 ainda não foi publicada' });
      return locked(RECORD, async () => {
        const current = await state();
        await store.save('counters', { ...current, usar: choice });
        return current.usar;
      });
    },
  };
}
