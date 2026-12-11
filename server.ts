import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApiRouter } from './server/routes.ts';

async function bootstrap(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  // Mount real Remindwell backend API routes
  app.use('/api', createApiRouter());

  // Never let unknown /api/* requests fall through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(500).send('Production build missing. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(
      `[remindwell] server listening on http://0.0.0.0:${port} (${isProd ? 'production' : 'dev'})`
    );
  });
}

bootstrap().catch((err) => {
  console.error('[remindwell] failed to start server:', err);
  process.exit(1);
});
