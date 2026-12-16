export const liveNewsletter = Object.freeze({
  id: 6,
  uuid: '347d53d1-7a7e-4f46-9f11-ae8db196a5d2',
  name: 'rogpLabs — Caderno de protótipos',
});

export const stageNewsletter = Object.freeze({
  id: 4,
  uuid: 'cad0f6ec-12eb-42d8-af6e-03eb96270a27',
  name: 'rogpLabs / stage',
});

export function isolatedNewsletter(base, uuid, credentials, request, internalOrigin, production = true) {
  const list = production ? liveNewsletter : stageNewsletter;
  const expectedOrigin = production ? 'https://listmonk.rogpe.tech' : 'https://stage.listmonk.rogpe.tech';
  const internalListmonk = /^http:\/\/[a-z][a-z0-9_-]*(?::[0-9]{1,5})?$/.test(base)
    && base === internalOrigin;
  if (!credentials || uuid !== list.uuid || (base !== expectedOrigin && !internalListmonk)) return null;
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
      const [visibleList] = data.results;
      return visibleList.id === list.id && visibleList.uuid === uuid && visibleList.name === list.name
        && visibleList.type === 'public' && visibleList.optin === 'double' && visibleList.status === 'active';
    },
    async subscribe(email) {
      // Only a successful creation can trigger confirmation. The provider owns email uniqueness.
      const response = await call('/api/subscribers', {
        email,
        name: email,
        status: 'enabled',
        lists: [list.id],
        preconfirm_subscriptions: false,
      });
      if (!response.ok) return false;
      const { data: subscriber } = await response.json();
      if (!Number.isSafeInteger(subscriber?.id) || subscriber.id < 1 || subscriber.lists?.length !== 1
        || subscriber.lists[0]?.id !== list.id
        || subscriber.lists[0]?.subscription_status !== 'unconfirmed') return false;
      const confirmation = await call(`/api/subscribers/${subscriber.id}/optin`, {});
      return confirmation.ok && (await confirmation.json()).data === true;
    },
  };
}
