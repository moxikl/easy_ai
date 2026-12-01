export async function analyzePrompt(baseUrl, prompt, signal) {
    const request = async (route) => {
        const response = await fetch(baseUrl + route, {
            method: 'POST',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt }),
            signal,
        });
        if (!response.ok) throw new Error('Analysis service unavailable');
        return response.json();
    };
    const [scoreData, analysisData] = await Promise.all([request('/score'), request('/analyze')]);
    if (
        !Number.isFinite(scoreData.score) ||
        !Array.isArray(scoreData.tips) ||
        !['total_tokens', 'ewk_wh', 'water_liters', 'costs_euro'].every((key) =>
            Number.isFinite(analysisData[key]),
        )
    ) {
        throw new Error('Incomplete analysis');
    }
    return { scoreData, analysisData };
}

export function resourceMetrics(data) {
    const display = (value) => value.toLocaleString('en', { maximumSignificantDigits: 4 });
    return [
        ['Energy', display(data.ewk_wh) + ' Wh'],
        ['Water', display(data.water_liters) + ' L'],
        ['Electricity cost', '€' + display(data.costs_euro)],
        ['Total tokens', display(data.total_tokens)],
    ];
}
