import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run build` = client build + SSR build of src/entry-server.jsx + prerender.js,
// which writes fully rendered HTML for static routes into dist/.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Local PHP API, e.g. `php -S localhost:8000 -t ../backend` (plus /images served by Vite).
  const apiTarget = env.VITE_API_PROXY || 'http://localhost:8000';

  return {
    plugins: [react()],
    base: '/',
    server: {
      port: 5173,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: true },
        '/uploads': { target: apiTarget, changeOrigin: true },
        '/sitemap.xml': { target: apiTarget, changeOrigin: true, rewrite: () => '/sitemap.php' },
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      assetsInlineLimit: 4096,
      cssCodeSplit: true,
    },
    ssr: {
      // Bundle into the SSR build so Node resolves it without CJS/ESM interop issues.
      noExternal: ['react-helmet-async'],
    },
  };
});
