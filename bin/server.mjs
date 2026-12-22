// Ponto de entrada do processo: `node bin/server.mjs` (Dockerfile e `pnpm start`).
import { createApp } from '../config/application.mjs';

const app = await createApp();
app.server.listen(Number(process.env.PORT || 8080), '0.0.0.0', () => { void app.retry().catch(() => {}); });
process.on('SIGTERM', () => app.server.close(() => process.exit(0)));
