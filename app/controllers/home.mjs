// GET /: a página inicial na versão escolhida para quem abriu (app/services/home-versions.mjs).
export default ({ homeVersions, pages }) => ({
  async show({ req, res, url }) {
    const { version, preview, setCookie } = await homeVersions.choose(req, url);
    await pages.home(req, res, url, version, {
      // Resposta própria de cada pessoa: nenhum cache compartilhado pode guardar nem trocar versões.
      'cache-control': 'private, no-cache', vary: 'Accept-Encoding, Cookie, User-Agent',
      ...(setCookie && { 'set-cookie': setCookie }), ...(preview && { 'x-robots-tag': 'noindex, nofollow' }),
    });
  },
});
