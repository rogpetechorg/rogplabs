// Cadastro e consulta da inscrição na lista de duplo opt-in.
export default ({ store, outbox, waitlist, newsletter }) => {
  const listmonk = newsletter.waitlist;
  const link = (entry, state) => waitlist.linkListmonk(entry.id, entry.listmonkId, newsletter.scope, state);

  async function reconcile(entry, status) {
    if (status === 'confirmed') {
      if (await link(entry, 'confirmado')) await waitlist.confirm(entry.id, 'email');
    } else if (status === 'unsubscribed') {
      await link(entry, 'descadastrado');
      await waitlist.revoke(entry, 'email', 'listmonk');
    } else if (status === 'suprimido') await link(entry, 'suprimido');
    else return false;
    return true;
  }

  function checkScope(entry) {
    if (entry.listmonkScope && entry.listmonkScope !== newsletter.scope) throw new Error('listmonk_escopo_alterado');
  }

  return {
    async inscrever(id, job) {
      let entry = await store.get('waitlist', id);
      if (!entry?.consentimentos.email) return true;
      if (!listmonk) return 'ignorar';
      checkScope(entry);
      if (!entry.listmonkId) {
        if (!await listmonk.ready()) throw new Error('listmonk_lista_indisponivel');
        const membership = await listmonk.join(entry.email, entry.nome, {
          rogplabs_fila: entry.codigo, rogplabs_fila_tentativa: id,
        });
        const state = membership.fresh ? 'pendente' : job.lastError.startsWith('listmonk_optin_') ? 'revisao' : 'anterior';
        entry = await waitlist.linkListmonk(id, membership.id, newsletter.scope, state);
        if (!entry || await reconcile(entry, membership.status)) return true;
      }

      const current = await listmonk.status(entry.listmonkId, entry.email);
      if (await reconcile(entry, current)) return true;
      if (current === 'unconfirmed' && entry.listmonkOptin === 'pendente') {
        if (!await listmonk.ready()) throw new Error('listmonk_lista_indisponivel');
        // Após gravar enviando, uma queda ou uma resposta ambígua exige conferência, sem novo POST.
        if (!await link(entry, 'enviando')) return true;
        const result = await listmonk.sendOptin(entry.listmonkId);
        await link(entry, result.state);
        if (result.error) throw new Error(result.error);
      } else if (entry.listmonkOptin === 'enviando') await link(entry, 'revisao');
      await outbox.enqueue('listmonk.confirmacao', id, { delaySeconds: 60 });
      return true;
    },

    async confirmacao(id) {
      const entry = await store.get('waitlist', id);
      if (!entry?.consentimentos.email || !entry.listmonkId) return true;
      if (!listmonk) return 'ignorar';
      checkScope(entry);
      return await reconcile(entry, await listmonk.status(entry.listmonkId, entry.email)) ? true : 'aguardar';
    },
  };
};
