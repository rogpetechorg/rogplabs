// Catálogo público em JSON (a loja em /recursos é renderizada no servidor pelo Astro com os mesmos dados).
import { publicView } from '../models/product.mjs';

export default ({ products }) => ({
  async index({ json }) { return json(200, { produtos: (await products.catalog()).map(publicView) }); },
  async show({ params, json }) {
    const product = await products.get(params.id);
    return products.visible(product) ? json(200, publicView(product)) : json(404, { error: 'not_found' });
  },
});
