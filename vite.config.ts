import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { isAllowed } from './api/_policy.ts';

export default defineConfig(({ mode }) => {
  // Non-VITE_ variables stay on the dev server and are never bundled.
  const env = loadEnv(mode, process.cwd(), '');
  const demo = env.COINGECKO_PLAN === 'demo';

  return {
    plugins: [react()],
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
