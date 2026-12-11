import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@bookly/shared-types': path.resolve(
        __dirname,
        '../../packages/shared-types/src/index.ts',
      ),
      '@bookly/design-tokens/css': path.resolve(
        __dirname,
        '../../packages/design-tokens/src/css-variables.css',
      ),
      '@bookly/design-tokens': path.resolve(
        __dirname,
        '../../packages/design-tokens/src/index.ts',
      ),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('recharts') || id.includes('d3-')) {
            return 'vendor-charts';
          }
          if (id.includes('framer-motion') || id.includes('motion-')) {
            return 'vendor-motion';
          }
          if (
            id.includes('@heroui') ||
            id.includes('react-aria') ||
            id.includes('react-stately') ||
            id.includes('@internationalized')
          ) {
            return 'vendor-heroui';
          }
          if (
            id.includes('react-dom') ||
            id.includes('/react/') ||
            id.includes('@tanstack')
          ) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
});
