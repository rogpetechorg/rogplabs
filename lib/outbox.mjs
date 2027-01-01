// Outbox: todo efeito externo (Listmonk, Twenty, gateway de eventos) vira um registro em DATA_DIR/outbox
// antes de acontecer. Quem chama só grava; uma falha externa nunca quebra o cadastro ou a compra.
//
// Cada tópico tem um handler que recebe o id do registro e devolve:
//   true          → feito
//   'aguardar'    → ainda não (ex.: confirmação de e-mail pendente); consulta de novo mais tarde
//   'ignorar'     → integração não configurada neste ambiente
//   'insistir'    → falha que não pode ser abandonada: repete com a mesma espera, sem limite de tentativas
//   false / erro  → falha; nova tentativa com espera crescente até MAX_ATTEMPTS
import { keyFor } from './tokens.mjs';

const WAIT_SECONDS = [30, 120, 600, 1800, 3600, 10800, 21600];
export const MAX_ATTEMPTS = 12;
export const MAX_CHECKS = 60;

export function createOutbox({ store, locked, now = Date.now }) {
  const handlers = {};
  let running = false;
  const at = (offsetSeconds = 0) => new Date(now() + offsetSeconds * 1000).toISOString();
  const wait = n => WAIT_SECONDS[Math.min(n, WAIT_SECONDS.length - 1)];

  const api = {
    register(topic, handler) { handlers[topic] = handler; },

    // A chave idempotente é tópico + registro: enfileirar o mesmo efeito duas vezes devolve o job existente.
    async enqueue(topic, ref, { key = `${topic}:${ref}`, delaySeconds = 0 } = {}) {
      if (!handlers[topic]) throw new Error(`topico_desconhecido:${topic}`);
      const job = { id: keyFor('outbox', key), key, topic, ref, state: 'pendente', attempts: 0, checks: 0, lastError: '', nextAt: at(delaySeconds), createdAt: at(), updatedAt: at() };
      if (!await store.create('outbox', job)) return store.get('outbox', job.id);
      if (!delaySeconds) void api.process(job.id).catch(() => {});
      return job;
    },

    async process(id) {
      return locked(`outbox:${id}`, async () => {
        const job = await store.get('outbox', id);
        if (job?.state !== 'pendente' || Date.parse(job.nextAt) > now()) return job;
        let result;
        try { result = await handlers[job.topic](job.ref, job); } catch (error) { result = error; }
        const next = { ...job, updatedAt: at() };
        if (result === true) Object.assign(next, { state: 'feito', lastError: '' });
        else if (result === 'ignorar') Object.assign(next, { state: 'ignorado', lastError: 'sem_configuracao' });
        else if (result === 'aguardar') {
          next.checks += 1;
          Object.assign(next, next.checks >= MAX_CHECKS ? { state: 'expirado' } : { nextAt: at(wait(next.checks)) });
        } else {
          next.attempts += 1;
          next.lastError = String(result instanceof Error ? result.message : 'resposta_recusada').slice(0, 200);
          Object.assign(next, next.attempts >= MAX_ATTEMPTS && result !== 'insistir' ? { state: 'falhou' } : { nextAt: at(wait(next.attempts)) });
        }
        await store.save('outbox', next);
        return next;
      });
    },

    // Chamado a cada 30 s pelo servidor. Processa até 100 jobs vencidos por rodada.
    async run() {
      if (running) return; running = true;
      try {
        let count = 0;
        for await (const job of store.records('outbox')) {
          if (job.state !== 'pendente' || Date.parse(job.nextAt) > now()) continue;
          await api.process(job.id);
          if (++count >= 100) break;
        }
      } finally { running = false; }
    },

    // Administração: recoloca na fila um job que falhou, expirou ou foi ignorado.
    async retry(id) {
      return locked(`outbox:${id}`, async () => {
        const job = await store.get('outbox', id);
        if (!job) return null;
        const next = { ...job, state: 'pendente', attempts: 0, checks: 0, nextAt: at(), updatedAt: at() };
        await store.save('outbox', next);
        return next;
      });
    },
  };
  return api;
}
