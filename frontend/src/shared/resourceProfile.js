// The browser also serves offline demo data, saved receipts and older analysis APIs.
// Reference cases for this profile are shared with the Python estimator tests.
export const profileId = 'text-inference-2025-v1';
export const sources = {
    energy: 'https://epoch.ai/gradient-updates/how-much-energy-does-chatgpt-use',
    water: 'https://arxiv.org/html/2508.15734v1',
    carbon: 'https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references',
    search: 'https://googleblog.blogspot.com/2009/01/powering-google-search.html',
};

export function resources(input, output) {
    const energy = input * ((2.4 - 0.3) / 10_000) + output * (0.3 / 500);
    const kwh = energy / 1000;
    return {
        energy,
        water: kwh * (0.26 / 0.24),
        cost: kwh * 0.15,
        co2_kg: kwh * 0.394,
        searches_2009: energy / 0.3,
    };
}

export const validTokens = (n) => Number.isSafeInteger(n) && n >= 0;

export function estimateAnalysis(data, output = data.tokens_out) {
    if (!validTokens(data.tokens_in) || !validTokens(output)) throw new Error('Missing token counts');
    if (data.model_id === profileId && output === data.tokens_out &&
        [data.total_tokens, data.ewk_wh, data.joule_total, data.water_liters, data.costs_euro,
            data.co2_kg, data.searches_2009].every(Number.isFinite)) return data;
    const impact = resources(data.tokens_in, output);
    return {
        ...data,
        model_id: profileId,
        tokens_out: output,
        total_tokens: data.tokens_in + output,
        ewk_wh: impact.energy,
        joule_total: impact.energy * 3600,
        water_liters: impact.water,
        costs_euro: impact.cost,
        co2_kg: impact.co2_kg,
        searches_2009: impact.searches_2009,
    };
}
