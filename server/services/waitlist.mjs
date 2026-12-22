// Fila do lançamento: cadastro sem duplicar (e-mail e telefone E.164), posição real, indicação que só conta
// depois da confirmação dupla, registro de consentimentos e efeitos externos pela outbox.
import { randomUUID } from 'node:crypto';
import { ROUTING } from '../../public/measurement-contract.js';
import { keyFor, hashSecret, newSecret, safeEqual } from '../lib/tokens.mjs';
import { HttpError } from '../http/respond.mjs';
import { validateSignup, newRefCode, isRefCode, rank, publicEntry, adminEntry, isOptOut, confirmationCode, toE164, crmPayload } from '../models/waitlist.mjs';
import { deliverIntake } from './crm.mjs';

export function createWaitlist({ config, store, locked, outbox, funnel, listmonk, request }) {
  const { bonus, interests, whatsappNumber } = config.waitlist;
  const consentVersion = config.launch.consentimento.versao;
  const now = () => new Date().toISOString();
  const indexKey = (kind, value) => keyFor(`fila-${kind}`, value);

  async function lookup(email, telefone) {
    for (const [kind, value] of [['email', email], ['telefone', telefone]]) {
      if (!value) continue;
      const index = await store.get('waitlistKeys', indexKey(kind, value));
      if (index) return store.get('waitlist', index.entry);
    }
    return null;
  }

  async function logConsent(entry, canal, concedido, origem) {
    await store.create('consents', { id: randomUUID(), fila: entry.id, canal, acao: concedido ? 'concedido' : 'revogado', origem, versao: consentVersion, criadoEm: now() });
  }

  async function nextSequence() {
    const counter = (await store.get('counters', 'fila')) ?? { id: 'fila', valor: 0 };
    counter.valor += 1;
    await store.save('counters', counter);
    return counter.valor;
  }

  async function uniqueCode(entryId) {
    for (;;) { const codigo = newRefCode(); if (await store.create('referralCodes', { id: codigo, entry: entryId })) return codigo; }
  }

  async function positionOf(entry) { return rank(await store.all('waitlist'), bonus).get(entry.id) ?? null; }

  const whatsappLink = entry => whatsappNumber && entry.telefone && entry.consentimentos.whatsapp && !entry.whatsappSaidaEm
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Confirmar fila rogpLabs ${entry.codigo}`)}` : '';

  async function view(entry) {
    return { ...publicEntry(entry, await positionOf(entry)), link: `${config.publicOrigin}/?ref=${entry.codigo}`, whatsappLink: whatsappLink(entry) };
  }

  // Confirmação dupla (e-mail no Listmonk ou mensagem no WhatsApp). Credita a indicação uma única vez.
  async function confirm(entryId, canal) {
    return locked('fila', async () => {
      const entry = await store.get('waitlist', entryId);
      if (!entry || entry.confirmadoEm) return entry;
      Object.assign(entry, { confirmadoEm: now(), canalConfirmacao: canal, atualizadoEm: now() });
      await store.save('waitlist', entry);
      if (entry.indicadoPor) {
        const referrer = await store.get('waitlist', entry.indicadoPor);
        if (referrer) { referrer.indicacoesConfirmadas = (referrer.indicacoesConfirmadas || 0) + 1; referrer.atualizadoEm = now(); await store.save('waitlist', referrer); }
      }
      await funnel.emit('doi_confirmed', entry.id, { form: 'waitlist', channel: canal });
      return entry;
    });
  }

  // Efeitos externos, sempre pela outbox.
  outbox.register('listmonk.inscrever', async (id, job) => {
    const entry = await store.get('waitlist', id);
    if (!entry?.consentimentos.email) return true;
    if (!listmonk) return 'ignorar';
    const { id: listmonkId, status } = await listmonk.join(entry.email, entry.nome, { rogplabs_fila: entry.codigo }, { retryOptin: job.lastError.startsWith('listmonk_optin') });
    await locked('fila', async () => { const fresh = await store.get('waitlist', id); fresh.listmonkId = listmonkId; await store.save('waitlist', fresh); });
    if (status === 'confirmed') await confirm(id, 'email');
    else await outbox.enqueue('listmonk.confirmacao', id, { delaySeconds: 60 });
    return true;
  });
  outbox.register('listmonk.confirmacao', async id => {
    const entry = await store.get('waitlist', id);
    if (!entry || entry.confirmadoEm || !entry.listmonkId) return true;
    if (!listmonk) return 'ignorar';
    const status = await listmonk.status(entry.listmonkId);
    if (status === 'confirmed') { await confirm(id, 'email'); return true; }
    if (status === 'unsubscribed') { await revoke(entry, 'email', 'listmonk'); return true; }
    return 'aguardar';
  });
  outbox.register('crm.fila', async id => {
    const entry = await store.get('waitlist', id);
    if (!entry) return true;
    return deliverIntake(crmPayload(entry, { routing: ROUTING, version: config.launch.consentimento.versao, interests }), config.crm, request);
  });

  async function revoke(entry, canal, origem) {
    await locked('fila', async () => {
      const fresh = await store.get('waitlist', entry.id);
      if (!fresh.consentimentos[canal]) return;
      fresh.consentimentos[canal] = false;
      if (canal === 'whatsapp') fresh.whatsappSaidaEm = now();
      fresh.atualizadoEm = now();
      await store.save('waitlist', fresh);
      await logConsent(fresh, canal, false, origem);
    });
  }

  return {
    interests,

    // Cadastro. Repetir o mesmo e-mail ou telefone devolve a inscrição existente, sem duplicar.
    async join(input, { path = '/' } = {}) {
      const { signup, errors } = validateSignup(input, { interests });
      if (errors) throw new HttpError(422, 'invalid_input', { campos: errors });
      const result = await locked('fila', async () => {
        const existing = await lookup(signup.email, signup.telefone);
        if (existing) {
          // Novo consentimento entra; um canal já autorizado não é retirado por um formulário repetido.
          const granted = ['email', 'whatsapp'].filter(canal => signup.consentimentos[canal] && !existing.consentimentos[canal]);
          if (granted.includes('whatsapp') && !existing.telefone && signup.telefone && !await store.get('waitlistKeys', indexKey('telefone', signup.telefone))) {
            existing.telefone = signup.telefone;
            await store.create('waitlistKeys', { id: indexKey('telefone', signup.telefone), entry: existing.id });
          }
          for (const canal of granted) {
            if (canal === 'whatsapp' && !existing.telefone) continue;
            existing.consentimentos[canal] = true;
            if (canal === 'whatsapp') delete existing.whatsappSaidaEm;
            await logConsent(existing, canal, true, 'formulario');
          }
          existing.interesses = [...new Set([...existing.interesses, ...signup.interesses])];
          existing.atualizadoEm = now();
          await store.save('waitlist', existing);
          return { entry: existing, created: false, granted };
        }
        const id = randomUUID(), secret = newSecret(24);
        const referrer = signup.atribuicao.ref ? await store.get('referralCodes', signup.atribuicao.ref) : null;
        const entry = {
          id, ...signup, codigo: await uniqueCode(id), sequencia: await nextSequence(), indicadoPor: referrer?.entry ?? null,
          indicacoesConfirmadas: 0, versaoConsentimento: consentVersion, segredoHash: hashSecret(secret), criadoEm: now(), atualizadoEm: now(),
        };
        await store.create('waitlist', entry);
        await store.create('waitlistKeys', { id: indexKey('email', entry.email), entry: id });
        if (entry.telefone) await store.create('waitlistKeys', { id: indexKey('telefone', entry.telefone), entry: id });
        for (const canal of ['email', 'whatsapp']) if (entry.consentimentos[canal]) await logConsent(entry, canal, true, 'formulario');
        return { entry, created: true, secret, granted: ['email', 'whatsapp'].filter(canal => entry.consentimentos[canal]) };
      });
      const { entry } = result;
      // Gravado no banco: daqui em diante nada externo pode desfazer o cadastro.
      if (result.granted.includes('email')) await outbox.enqueue('listmonk.inscrever', entry.id).catch(() => {});
      if (result.created) {
        await outbox.enqueue('crm.fila', entry.id).catch(() => {});
        await funnel.emit('form_submit_success', entry.id, { form: 'waitlist', campaign: entry.atribuicao.utm_campaign?.toLowerCase() }, path).catch(() => {});
      }
      return { created: result.created, ...(result.secret ? { segredo: result.secret } : {}), ...await view(entry) };
    },

    // Consulta da própria inscrição: código + segredo devolvido no cadastro.
    async me(codigo, segredo) {
      const code = isRefCode(codigo) ? await store.get('referralCodes', codigo) : null;
      const entry = code ? await store.get('waitlist', code.entry) : null;
      if (!entry || !safeEqual(entry.segredoHash, hashSecret(segredo || ''))) throw new HttpError(404, 'not_found');
      return view(entry);
    },

    confirm,

    // Mensagem recebida no WhatsApp (repassada por operador ou agente): SAIR/PARAR retira o consentimento;
    // "Confirmar fila <código>" vale como confirmação do número.
    async whatsappMessage(telefone, mensagem) {
      const phone = toE164(telefone);
      if (!phone) throw new HttpError(422, 'invalid_input', { campos: { telefone: 'Telefone inválido' } });
      const index = await store.get('waitlistKeys', indexKey('telefone', phone));
      const entry = index ? await store.get('waitlist', index.entry) : null;
      if (!entry) return { acao: 'nenhuma', motivo: 'telefone_desconhecido' };
      if (isOptOut(mensagem)) { await revoke(entry, 'whatsapp', 'whatsapp'); return { acao: 'saida_registrada', fila: entry.id }; }
      const code = confirmationCode(mensagem);
      if (code && code === entry.codigo && entry.consentimentos.whatsapp) { await confirm(entry.id, 'whatsapp'); return { acao: 'confirmado', fila: entry.id }; }
      return { acao: 'nenhuma', motivo: 'mensagem_nao_reconhecida' };
    },

    async list() {
      const entries = await store.all('waitlist');
      const positions = rank(entries, bonus);
      return entries.map(entry => adminEntry(entry, positions.get(entry.id) ?? null)).sort((a, b) => (a.posicao ?? 1e9) - (b.posicao ?? 1e9));
    },
    async consents(entryId) { return (await store.all('consents')).filter(item => item.fila === entryId).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)); },
  };
}
