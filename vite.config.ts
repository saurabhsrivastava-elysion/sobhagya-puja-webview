import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';

/** Same-origin path the browser uses for the API when VITE_DEV_PROXY=true (see src/lib/env.ts). */
const DEV_PROXY_PATH = '/__gw';

/**
 * Dev only: forwards /__gw/* to the API gateway, so localhost:3002 can use real data without the
 * services listing it in WEBVIEW_PUJA_BASE_URL (CORS). The webview cookie has no Domain, so it lands
 * on localhost; the activation redirect (to the deployed webview) is turned back into a local path.
 */
function gatewayProxy(target: string): Record<string, ProxyOptions> {
  return {
    [DEV_PROXY_PATH]: {
      target,
      changeOrigin: true,
      ws: true,
      rewrite: (path) => path.slice(DEV_PROXY_PATH.length) || '/',
      configure: (proxy) => {
        // Same-origin for the browser; the services' CORS lists do not know localhost.
        proxy.on('proxyReq', (req) => req.removeHeader('origin'));
        proxy.on('proxyReqWs', (req) => req.removeHeader('origin'));
        proxy.on('proxyRes', (res) => {
          const location = res.headers.location;
          if (location && /^https?:\/\//.test(location) && !location.startsWith(target)) {
            const url = new URL(location);
            res.headers.location = `${url.pathname}${url.search}`;
          }
        });
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const proxy =
    env.VITE_DEV_PROXY === 'true' && env.VITE_API_URL ? gatewayProxy(env.VITE_API_URL) : undefined;
  return {
    // 3000 is the admin panel; auth-service's WEBVIEW_PUJA_BASE_URL points here locally.
    // allowedHosts: lets the dev server be shared through a Cloudflare quick tunnel.
    server: { port: 3002, strictPort: true, allowedHosts: ['.trycloudflare.com'], proxy },
    resolve: { tsconfigPaths: true },
    envPrefix: ['VITE_'],
    build: {
      rolldownOptions: {
        onwarn(warning, warn) {
          if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return;
          warn(warning);
        },
      },
    },
    plugins: [tailwindcss(), tanstackStart({ srcDirectory: 'src' }), viteReact(), nitro()],
  };
});
