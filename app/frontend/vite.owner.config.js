import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  base: '/manage/',
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      '@core': path.resolve(import.meta.dirname, '../../core')
    }
  },
  build: {
    outDir: 'dist-owner',
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(import.meta.dirname, 'owner.html')
    }
  }
});
