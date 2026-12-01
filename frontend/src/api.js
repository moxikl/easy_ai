import { analyzePrompt } from './analysis-client';

const base = import.meta.env.DEV
    ? '/easyai-api'
    : (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

export async function checkHealth() {
    try {
        const response = await fetch(base + '/health', {
            cache: 'no-store',
            signal: AbortSignal.timeout(12000),
        });
        return response.ok && (await response.json()).status === 'ok';
    } catch {
        return false;
    }
}

export function fetchAllData(prompt) {
    return analyzePrompt(base, prompt, AbortSignal.timeout(30000));
}

export async function fetchCommunity(days, signal) {
    const response = await fetch(base + '/community/summary?days=' + days, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('Community totals unavailable');
    return response.json();
}
