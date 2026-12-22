// Ponto de entrada do processo: `node server/index.mjs` (Dockerfile e `pnpm start`).
import { createApp } from './app.mjs';

const app = await createApp();
app.server.listen(Number(process.env.PORT || 8080), '0.0.0.0', () => { void app.retry().catch(() => {}); });
process.on('SIGTERM', () => app.server.close(() => process.exit(0)));
