import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({mode}) => {
  const env=loadEnv(mode,'.','');
  return {
    plugins: [react()],
    base: env.VITE_BASE_PATH || '/',
    build: { outDir: 'dist', sourcemap: false },
    server: {
      proxy: { '/api': env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8080' }
    }
  };
});
