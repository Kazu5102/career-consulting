// server.ts - v7.11 - 2026-11-26 - 案C: 相談わんこ「レオ」5表情高画質フルフレーム再切り出し・円枠いっぱい配置最適化
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

export const SERVER_VERSION = '7.11';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const getCliArg = (flag: string): string | undefined => {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const eqArg = process.argv.find((arg) => arg.startsWith(`${flag}=`));
  return eqArg ? eqArg.split('=')[1] : undefined;
};

const cliPort = Number(getCliArg('--port'));
const envPort = Number(process.env.PORT);
const nginxPort = Number(process.env.NGINX_PORT);
const safeEnvPort = envPort && envPort !== nginxPort ? envPort : 0;
const PORT = cliPort || safeEnvPort || Number(process.env.DEFAULT_APP_PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  // JSONリクエストボディのパース（対話履歴送信に対応）
  app.use(express.json({ limit: '4mb' }));

  // Zero-Trust ステートレス Gemini API プロキシエンドポイント（初回リクエスト時に遅延読込して起動時間を短縮）
  let cachedProxyHandler: ((req: express.Request, res: express.Response) => Promise<void>) | null = null;
  app.post('/api/gemini-proxy', async (req, res) => {
    if (!cachedProxyHandler) {
      const mod = await import('./api/gemini-proxy.ts');
      cachedProxyHandler = mod.default;
    }
    await cachedProxyHandler(req, res);
  });

  app.all('/api/gemini-proxy', (_req, res) => {
    res.status(405).json({ error: 'Method Not Allowed' });
  });

  if (!isProduction) {
    let viteMiddleware: ((req: express.Request, res: express.Response, next: express.NextFunction) => void) | null = null;
    const viteReady = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true, hmr: false },
          appType: 'spa',
        })
      )
      .then((vite) => {
        viteMiddleware = vite.middlewares;
        return vite;
      });

    viteReady.catch((err) => {
      console.error('❌ Failed to initialize Vite middleware:', err);
    });

    app.use(async (req, res, next) => {
      try {
        if (!viteMiddleware) {
          await viteReady;
        }
        viteMiddleware!(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 [Server v${SERVER_VERSION}] Listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('❌ Failed to start Express server:', err);
  process.exit(1);
});
