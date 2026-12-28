// Vagas com prazo, contadas por todos os processos que usam o mesmo DATA_DIR (a troca de versão sobrepõe dois).
// Cada vaga é uma linha em SQLite: contar e ocupar acontecem na mesma transação exclusiva. Se o processo cair,
// a vaga continua ocupada até o prazo e depois se libera sozinha.
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { createLocks } from './locks.mjs';

const RETRY_MS = 250;

export function createSlots(path, { max, leaseMs }) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout = 2000; CREATE TABLE IF NOT EXISTS slots (id TEXT PRIMARY KEY, holder TEXT NOT NULL, until INTEGER NOT NULL)');
  const expire = db.prepare('DELETE FROM slots WHERE until <= ?');
  const others = db.prepare('SELECT count(*) AS n FROM slots WHERE id <> ?');
  const occupy = db.prepare('INSERT INTO slots (id, holder, until) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET holder = excluded.holder, until = excluded.until');
  const extend = db.prepare('UPDATE slots SET until = ? WHERE id = ? AND holder = ?');
  const free = db.prepare('DELETE FROM slots WHERE id = ? AND holder = ?');
  const inOrder = createLocks();

  function take(id) {
    const holder = randomUUID(), now = Date.now();
    db.exec('BEGIN IMMEDIATE');
    try {
      expire.run(now);
      const open = others.get(id).n < max;
      if (open) occupy.run(id, holder, now + leaseMs);
      db.exec('COMMIT');
      return open ? { renew: () => { extend.run(Date.now() + leaseMs, id, holder); }, release: () => { free.run(id, holder); } } : null;
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  return {
    // Espera a vez por ordem de chegada neste processo, até waitMs. Sem vaga nesse tempo, devolve null.
    acquire(id, waitMs) {
      const deadline = Date.now() + waitMs;
      return inOrder('fila', async () => {
        for (;;) {
          let slot = null;
          try { slot = take(id); } catch (error) { console.error('vagas indisponíveis', error.message); }
          if (slot || Date.now() >= deadline) return slot;
          await new Promise(resolve => setTimeout(resolve, RETRY_MS));
        }
      });
    },
    close: () => db.close(),
  };
}
