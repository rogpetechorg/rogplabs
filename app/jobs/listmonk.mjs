// Jobs do Listmonk: inscrição na lista da fila e acompanhamento da confirmação dupla.
export default ({ store, outbox, waitlist, newsletter }) => {
  const listmonk = newsletter.waitlist;
  return {
    async inscrever(id, job) {
      const entry = await store.get('waitlist', id);
      if (!entry?.consentimentos.email) return true;
      if (!listmonk) return 'ignorar';
      const { id: listmonkId, status } = await listmonk.join(entry.email, entry.nome, { rogplabs_fila: entry.codigo }, { retryOptin: job.lastError.startsWith('listmonk_optin') });
      await waitlist.linkListmonk(id, listmonkId);
      if (status === 'confirmed') await waitlist.confirm(id, 'email');
      else await outbox.enqueue('listmonk.confirmacao', id, { delaySeconds: 60 });
      return true;
    },

    async confirmacao(id) {
      const entry = await store.get('waitlist', id);
      if (!entry || entry.confirmadoEm || !entry.listmonkId) return true;
      if (!listmonk) return 'ignorar';
      const status = await listmonk.status(entry.listmonkId);
      if (status === 'confirmed') { await waitlist.confirm(id, 'email'); return true; }
      if (status === 'unsubscribed') { await waitlist.revoke(entry, 'email', 'listmonk'); return true; }
      return 'aguardar';
    },
  };
};
