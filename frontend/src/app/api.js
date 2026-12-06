import { extensionJev, websiteKey } from './website-jev.js';
import { requestJevReview, verifyJevKey } from '../shared/jev-client.js';
import { profileId, resources } from '../shared/resourceProfile.js';
import { analyzePrompt, scorePrompt } from '../shared/analysis-client.js';

const base = import.meta.env.DEV
    ? '/easyai-api'
    : (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export async function checkHealth() {
    try {
        const response = await fetch(base + '/health', {
            cache: 'no-store',
            signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) return 'offline';
        const health = await response.json();
        if (health.status !== 'ok') return 'offline';
        return health.api_version === 2 ? 'online' : 'incompatible';
    } catch {
        return 'offline';
    }
}

export function fetchAllData(prompt, keySource) {
    const score = (text, signal) => keySource === 'extension'
        ? extensionJev('score-submission', { prompt: text })
        : scorePrompt(base, text, signal, websiteKey(), true);
    return analyzePrompt(base, prompt, AbortSignal.timeout(30000), undefined, score);
}

export async function fetchCommunity(days, signal) {
    const response = await fetch(base + '/community/summary?days=' + days, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('Community totals unavailable');
    const data = await response.json();
    // Older community services return the original estimates as well as token counts.
    if (data.profile_id !== profileId) {
        for (const row of [data.totals, ...data.daily]) Object.assign(row, resources(row.input, row.output));
    }
    return data;
}

export function communityApiUrl() {
    return new URL(base, window.location.origin).href.replace(/\/+$/, '');
}

export function fetchJevReview(mode, text, keySource) {
    return keySource === 'extension' ? extensionJev('jev-review', { mode, text })
        : requestJevReview(base, mode, text, websiteKey());
}

export const verifyWebsiteKey = key => verifyJevKey(base, key);
