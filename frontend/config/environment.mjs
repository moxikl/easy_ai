import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

export const frontendRoot = fileURLToPath(new URL('../', import.meta.url));
export const devHost = '127.0.0.1';
export const devPort = 4826;
export const devApi = 'http://127.0.0.1:8000';

export function loadEnvironment(mode) {
    return loadEnv(mode, frontendRoot, ['VITE_', 'JEV_', 'COMMUNITY_']);
}
