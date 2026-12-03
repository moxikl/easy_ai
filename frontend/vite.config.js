import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), ['VITE_', 'COMMUNITY_', 'JEV_']);
    const communityApi = process.env.COMMUNITY_DEV_API || env.COMMUNITY_DEV_API;
    return {
        plugins: [
            react(),
            {
                name: 'local-extension-downloads',
                configureServer(server) {
                    // Keep the same public download links in dev while serving the local API build.
                    server.middlewares.use((request, _response, next) => {
                        if (/^\/downloads\/easyai-(chrome|firefox|impact)\.zip(?:\?|$)/.test(request.url || '')) {
                            request.url = '/extension-dist' + request.url;
                        }
                        next();
                    });
                },
            },
        ],
        server: {
            proxy: {
                ...(env.JEV_DEV_API ? {
                    '^/easyai-api/(review|score|jev/connection)$': {
                        target: env.JEV_DEV_API,
                        changeOrigin: true,
                        rewrite: (path) => path.replace(/^\/easyai-api/, ''),
                    },
                } : {}),
                ...(communityApi
                    ? {
                          '/easyai-api/community': {
                              target: communityApi,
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
    };
});
