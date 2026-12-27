// Página inicial: comparação das duas versões e escolha de qual fica no ar.
import { readJson } from '../../../lib/http/respond.mjs';

export default ({ homeVersions, audit }) => ({
  async show({ json }) { return json(200, await homeVersions.summary()); },
  async update({ req, actor, json }) {
    const usar = (await readJson(req))?.usar;
    const antes = await homeVersions.use(usar);
    await audit.log(actor, 'versoes.usar', usar, { antes });
    return json(200, await homeVersions.summary());
  },
});
