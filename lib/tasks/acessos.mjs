// Acessos liberados por e-mail.

export const ajuda = [
  'ver <email> | conceder <email> <produto> [--enviar-link] | revogar <email> <produto> | link <email>',
];

export default ({ flags, api, need, print }) => ({
  ver: async ([email]) => print(await api('GET', `/acessos?email=${encodeURIComponent(need(email, 'informe o e-mail'))}`)),
  conceder: async ([email, produto]) => print(await api('POST', '/acessos/conceder', { email, produto, enviarLink: Boolean(flags['enviar-link']) })),
  revogar: async ([email, produto]) => print(await api('POST', '/acessos/revogar', { email, produto })),
  link: async ([email]) => print(await api('POST', '/acessos/link', { email })),
});
