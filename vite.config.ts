import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { isAllowed } from './api/_policy.ts';
import { forwardRpc } from './api/_rpcPolicy.ts';

/** Serves /api/rpc in dev with the same handler the edge function runs in production. */
function rpcProxy(env: Record<string, string>): Plugin {
  return {
    name: 'fathom-rpc-proxy',
    configureServer(server) {
      server.middlewares.use('/api/rpc', (req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', async () => {
          try {
            const body = req.method === 'POST' ? Buffer.concat(chunks).toString('utf8') : undefined;
            const out = await forwardRpc(
              new Request('http://localhost/api/rpc', { method: req.method, body, headers: { 'content-type': 'application/json' } }),
              env,
            );
            res.statusCode = out.status;
            out.headers.forEach((v, k) => res.setHeader(k, v));
            res.end(Buffer.from(await out.arrayBuffer()));
          } catch (err) {
            res.statusCode = 502;
            res.end(`RPC proxy failed: ${String(err).slice(0, 200)}`);
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Non-VITE_ variables stay on the dev server and are never bundled.
  const env = loadEnv(mode, process.cwd(), '');
  const demo = env.COINGECKO_PLAN === 'demo';

  return {
    plugins: [react(), rpcProxy(env)],
    server: {
      proxy: {
        // Same contract as api/cg.ts in production: allow-listed GETs only, key added here.
        '/api/cg': {
          target: demo ? 'https://api.coingecko.com' : 'https://pro-api.coingecko.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/cg/, '/api/v3'),
          headers: env.COINGECKO_API_KEY ? { [demo ? 'x-cg-demo-api-key' : 'x-cg-pro-api-key']: env.COINGECKO_API_KEY } : {},
          bypass: (req) => {
            const path = (req.url ?? '').replace(/^\/api\/cg\//, '').split('?')[0] ?? '';
            if (req.method !== 'GET' || !isAllowed(path)) return false;
            return undefined;
          },
        },
      },
    },
  };
});
