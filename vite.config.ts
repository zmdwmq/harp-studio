import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      '@core': path.resolve(__dirname, 'src/core'),
      '@adapters': path.resolve(__dirname, 'src/adapters'),
    },
  },
  optimizeDeps: {
    exclude: ['onnxruntime-web'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('/node_modules/react/') || norm.includes('/node_modules/react-dom/')) {
            return 'react';
          }
          if (norm.includes('/node_modules/lucide-react/')) {
            return 'icons';
          }
          if (
            norm.includes('/node_modules/@breezystack/lamejs/') ||
            norm.endsWith('/src/core/mp3Encoder.ts') ||
            norm.endsWith('/src/core/wavEncoder.ts') ||
            norm.endsWith('/src/audio/VideoExporter.ts')
          ) {
            return 'audio-codecs';
          }
          if (
            norm.endsWith('/src/core/gradedCurriculum.ts') ||
            norm.endsWith('/src/core/chromaticScales.ts') ||
            norm.endsWith('/src/core/i18n.ts')
          ) {
            return 'practice-data';
          }
          return undefined;
        },
      },
    },
  },
});
