export const liveNewsletter = Object.freeze({
  id: 6,
  uuid: '347d53d1-7a7e-4f46-9f11-ae8db196a5d2',
  name: 'rogpLabs — Caderno de protótipos',
});

export function isolatedNewsletter(base, uuid, credentials, request, internalOrigin) {
  const internalListmonk = /^http:\/\/[a-z][a-z0-9_-]*(?::[0-9]{1,5})?$/.test(base)
    && base === internalOrigin;
  if (!credentials || uuid !== liveNewsletter.uuid || (base !== 'https://listmonk.rogpe.tech' && !internalListmonk)) return null;
  const authorization = 'Basic ' + Buffer.from(credentials).toString('base64');

  async function call(path, body) {
    return request(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { authorization, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    });
  }

  return {
    async ready() {
      const response = await call('/api/lists?page=1&per_page=2');
      if (!response.ok) return false;
      const { data } = await response.json();
      if (data?.total !== 1 || data.results?.length !== 1) return false;
      const [list] = data.results;
      return list.id === liveNewsletter.id && list.uuid === uuid && list.name === liveNewsletter.name
        && list.type === 'public' && list.optin === 'double' && list.status === 'active';
    },
    async subscribe(email) {
      // Only a successful creation can trigger confirmation. The provider owns email uniqueness.
      const response = await call('/api/subscribers', {
        email,
        name: email,
        status: 'enabled',
        lists: [liveNewsletter.id],
        preconfirm_subscriptions: false,
      });
      if (!response.ok) return false;
      const { data: subscriber } = await response.json();
      if (!Number.isSafeInteger(subscriber?.id) || subscriber.id < 1 || subscriber.lists?.length !== 1
        || subscriber.lists[0]?.id !== liveNewsletter.id
        || subscriber.lists[0]?.subscription_status !== 'unconfirmed') return false;
      const confirmation = await call(`/api/subscribers/${subscriber.id}/optin`, {});
      return confirmation.ok && (await confirmation.json()).data === true;
    },
  };
}
