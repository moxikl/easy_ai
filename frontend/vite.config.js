import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { devApi, devHost, devPort, loadEnvironment } from './config/environment.mjs';

import { projectFont } from './config/project-font.mjs';

const apiPrefix = '/easyai-api';

function proxyTo(target, prefix = apiPrefix) {
    return {
        target,
        changeOrigin: true,
        rewrite: path => path.slice(prefix.length),
    };
}

const localDownloads = {
    name: 'local-extension-downloads',
    configureServer(server) {
        server.middlewares.use((request, _response, next) => {
            if (/^\/downloads\/easyai-(chrome|firefox|impact)\.zip(?:\?|$)/.test(request.url || '')) {
                request.url = '/extension-dist' + request.url;
            }
            next();
        });
    },
};

export default defineConfig(({ mode }) => {
    const env = loadEnvironment(mode);
    const proxy = {};
    if (env.JEV_DEV_API) {
        proxy['^/easyai-api/(review|score|jev/connection)$'] = proxyTo(env.JEV_DEV_API);
    }
    if (env.COMMUNITY_DEV_API) {
        proxy['/easyai-api/community'] = proxyTo(env.COMMUNITY_DEV_API);
    }
    proxy[apiPrefix] = proxyTo(env.VITE_API_BASE_URL || devApi);
    proxy['/api/contact'] = proxyTo(env.VITE_API_BASE_URL || devApi, '/api');

    return {
        plugins: [react(), projectFont(), localDownloads],
        server: { host: devHost, port: devPort, strictPort: true, proxy },
    };
});
