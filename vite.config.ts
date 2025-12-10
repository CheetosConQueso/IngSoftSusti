import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
        '@/components': path.resolve(__dirname, 'src/components'),
        '@/screens': path.resolve(__dirname, 'src/screens'),
        '@/services': path.resolve(__dirname, 'src/services'),
        '@/context': path.resolve(__dirname, 'src/context'),
        '@/firebase': path.resolve(__dirname, 'src/firebase'),
        '@/config': path.resolve(__dirname, 'src/config'),
        '@/constants': path.resolve(__dirname, 'src/config/constants'),
        '@/types': path.resolve(__dirname, 'src/types'),
        '@/hooks': path.resolve(__dirname, 'src/hooks'),
        '@/data': path.resolve(__dirname, 'src/data'),
        '@/utils': path.resolve(__dirname, 'src/utils'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          // Separa las librerías de node_modules en chunks de "vendor".
          if (id.includes('node_modules')) {
            if (id.includes('firebase')) return 'vendor-firebase';
            if (id.includes('react')) return 'vendor-react';
            return 'vendor'; // Agrupa el resto en un chunk genérico.
          }
        },
      },
    },
  },
});
