import { defineConfig } from 'vite';
import tailwind from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const vendor = fileURLToPath(new URL('./vendor/cuelark/src', import.meta.url));
export default defineConfig({
  plugins: [tailwind()],
  resolve: { alias: {
    '@cuelark/ui': `${vendor}/registry/cuelark/ui`,
    '@cuelark/motion': `${vendor}/lib/motion.ts`,
    '@/registry/cuelark': `${vendor}/registry/cuelark`,
    '@/lib': `${vendor}/lib`,
  } },
  // agents-dashboard: the CQRS API runs on its own port (npm run dashboard).
  server: { proxy: { '/api': { target: `http://127.0.0.1:${process.env.API_PORT ?? 4174}`, changeOrigin: false } } },
  oxc: { jsx: { runtime: 'automatic' } },
});
