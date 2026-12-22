// Fila do lançamento: inscrições, consentimentos, confirmação manual e mensagens do WhatsApp.
import { UUID } from '../../../public/measurement-contract.js';
import { readJson, HttpError } from '../../../lib/http/respond.mjs';

export default ({ store, waitlist, audit }) => ({
  async index({ json }) {
    const inscricoes = await waitlist.list();
    return json(200, { total: inscricoes.length, confirmadas: inscricoes.filter(e => e.confirmadoEm).length, inscricoes });
  },
  async consents({ params, json }) {
    if (!UUID.test(params.id)) throw new HttpError(404, 'nao_encontrado');
    return json(200, { consentimentos: await waitlist.consents(params.id) });
  },
  async confirm({ params, actor, json }) {
    if (!UUID.test(params.id) || !await store.get('waitlist', params.id)) throw new HttpError(404, 'nao_encontrado');
    await waitlist.confirm(params.id, 'admin');
    await audit.log(actor, 'fila.confirmar', params.id);
    return json(200, { confirmado: true });
  },
  // Mensagem recebida no WhatsApp: { telefone, mensagem }. SAIR/PARAR registra a saída do canal.
  async whatsapp({ req, actor, json }) {
    const input = await readJson(req);
    const result = await waitlist.whatsappMessage(input?.telefone, input?.mensagem);
    if (result.fila) await audit.log(actor, `fila.whatsapp.${result.acao}`, result.fila);
    return json(200, result);
  },
});
