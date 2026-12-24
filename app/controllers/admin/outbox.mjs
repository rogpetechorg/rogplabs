// Efeitos externos pendentes, com falha ou concluídos, e a repetição manual de um deles.
import { UUID } from '../../../public/measurement-contract.js';
import { HttpError } from '../../../lib/http/respond.mjs';

export default ({ store, outbox, audit }) => ({
  async index({ url, json }) {
    const estado = url.searchParams.get('estado');
    const jobs = (await store.all('outbox')).filter(job => !estado || job.state === estado).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 500);
    return json(200, { jobs });
  },
  async retry({ params, actor, json }) {
    if (!UUID.test(params.id)) throw new HttpError(404, 'nao_encontrado');
    const job = await outbox.retry(params.id);
    if (!job) throw new HttpError(404, 'nao_encontrado');
    await audit.log(actor, 'outbox.repetir', job.key);
    void outbox.process(job.id).catch(() => {});
    return json(200, { job });
  },
});
