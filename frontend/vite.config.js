import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
    plugins: [react()],
    server: {
        proxy: {
            ...(process.env.COMMUNITY_DEV_API
                ? {
                      '/easyai-api/community': {
                          target: process.env.COMMUNITY_DEV_API,
                          changeOrigin: true,
                          rewrite: (path) => path.replace(/^\/easyai-api/, ''),
                      },
                  }
                : {}),
            '/easyai-api': {
                target: loadEnv(mode, process.cwd()).VITE_API_BASE_URL || 'http://127.0.0.1:8000',
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/easyai-api/, ''),
            },
        },
    },
}));
