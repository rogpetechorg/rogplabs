// Fila por chave: serializa escritas concorrentes sobre o mesmo registro dentro do processo.
export function createLocks() {
  const queues = new Map();
  return async function locked(key, task) {
    const previous = queues.get(key) || Promise.resolve();
    const next = previous.then(task, task); queues.set(key, next.catch(() => {}));
    try { return await next; } finally { if (queues.get(key) === next) queues.delete(key); }
  };
}
