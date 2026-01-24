/// <reference types="vitest/config" />
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function validateEnvPlugin(env: Record<string, string>) {
  return {
    name: 'validate-env',
    buildStart() {
      if (!env.VITE_BODHI_EXA_TOOLSET_SCOPE_UUID) {
        throw new Error(
          'Missing required environment variable: VITE_BODHI_EXA_TOOLSET_SCOPE_UUID\n' +
            'Please add it to your .env.local file or set it in your environment.'
        );
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    base: '/chat/',
    plugins: [validateEnvPlugin(env), react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
    },
  };
});
