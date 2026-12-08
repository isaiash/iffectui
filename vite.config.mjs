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
  oxc: { jsx: { runtime: 'automatic' } },
});
