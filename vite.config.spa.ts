import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  resolve: {
    alias: {
      '@tanstack/react-start': path.resolve(__dirname, './src/lib/muscle-suggestions.spa.ts'),
      '@/lib/muscle-suggestions.functions': path.resolve(__dirname, './src/lib/muscle-suggestions.spa.ts'),
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
