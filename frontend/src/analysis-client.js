import { number, energy, water, cost, carbon } from './impactScale.js';

import { jevPost } from './jev-client.js';
import { estimateAnalysis } from './resourceProfile.js';

async function postJson(url, payload, signal) {
    const response = await fetch(url, {
        method: 'POST',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Analysis service unavailable.');
    return data;
}

export async function scorePrompt(baseUrl, prompt, signal, key, includeFeedback = false) {
    if (!prompt.trim() || Array.from(prompt.trim()).length > 24000)
        throw new Error('Jev can score prompts of 1–24,000 characters.');
    const data = await jevPost(baseUrl, '/score', key, { prompt, include_feedback: includeFeedback }, signal);
    if (!['jev', 'rules'].includes(data?.scorer)) throw new Error('The API needs the Jev scoring update.');
    if (!Number.isFinite(data.score) || !Array.isArray(data.tips)) throw new Error('Incomplete Jev score.');
    return data;
}

export async function analyzePrompt(baseUrl, prompt, signal, outputTokens, score) {
    const [scoreData, analysisData] = await Promise.all([
        score(prompt, signal),
        postJson(baseUrl + '/analyze', { prompt, output_tokens: outputTokens }, signal),
    ]);
    return { scoreData, analysisData: estimateAnalysis(analysisData, outputTokens) };
}

export function resourceMetrics(data) {
    return [
        ['Energy', energy(data.ewk_wh)],
        ['Cooling water', water(data.water_liters)],
        ['CO₂ from electricity', carbon(data.co2_kg)],
        ['Electricity cost', cost(data.costs_euro)],
        ['Total tokens', number(data.total_tokens)],
        ['Google searches (2009 energy equivalent)', '≈ ' + number(data.searches_2009)],
    ];
}
