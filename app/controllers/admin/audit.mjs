// Registro de auditoria: quem escreveu o quê na administração.
export default ({ audit }) => ({
  async index({ json }) { return json(200, { registros: await audit.recent() }); },
});
