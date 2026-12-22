// Configura e publica o app no Dokploy.

export const ajuda = [
  'configurar [--app homologacao] [--admins "voce@x.com:admin"] [--deploy]   gera ACCESS_SECRET e ADMIN_TOKEN se faltarem',
  'publicar [--app homologacao|producao]   dispara o deploy no Dokploy',
];

export default ({ flags, setEnv, deployIf, secret }) => ({
  // Gera ACCESS_SECRET e ADMIN_TOKEN que faltarem e define ADMIN_EMAILS.
  configurar: async () => {
    const appName = flags.app || 'homologacao';
    const values = { ACCESS_SECRET: secret(), ADMIN_TOKEN: secret(), ...(flags.admins ? { ADMIN_EMAILS: flags.admins } : {}) };
    const changed = await setEnv(appName, values, { onlyMissing: ['ACCESS_SECRET', 'ADMIN_TOKEN'] });
    console.log(changed.length ? `Variáveis gravadas no Dokploy (${appName}): ${changed.join(', ')}` : 'Nada a mudar.');
    await deployIf(appName);
  },
  publicar: async () => { flags.deploy = true; await deployIf(flags.app || 'homologacao'); },
});
