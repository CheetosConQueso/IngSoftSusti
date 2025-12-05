import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      define: {
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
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
        }
      }
    };
});
