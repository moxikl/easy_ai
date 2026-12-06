import { resources } from '../../shared/resourceProfile.js';

export const defaultDemoTokens = 100_000;

// A 30-day example. All periods are slices of the same ledger in UTC.
export function demoImpact(days, now = new Date(), tokenTotal = defaultDemoTokens) {
    const daily = [];
    const totals = { prompts: 0, input: 0, output: 0, agent_input: 0, agent_output: 0, ...resources(0, 0) };
    // Allocate whole counts via cumulative shares to keep every total exact.
    const weights = Array.from({ length: 30 }, (_, i) => 4 + ((i * 13 + 5) % 17));
    const weight = weights.reduce((sum, n) => sum + n, 0);
    let elapsed = weights.slice(0, Math.max(0, 30 - days)).reduce((sum, n) => sum + n, 0);
    const reports = Math.max(1, Math.round(tokenTotal / 500));
    const reportsThrough = (w) => Math.round(reports * (w / weight));
    for (let offset = days - 1; offset >= 0; offset--) {
        const w = weights[29 - offset] || 0;
        const previousReports = reportsThrough(elapsed);
        const nextReports = reportsThrough(elapsed + w);
        const before = Math.floor(tokenTotal * (previousReports / reports));
        const after = Math.floor(tokenTotal * (nextReports / reports));
        const tokens = after - before;
        const output = Math.floor(after * 0.6) - Math.floor(before * 0.6);
        const row = {
            prompts: nextReports - previousReports,
            input: tokens - output,
            output,
            agent_input: 0,
            agent_output: 0,
        };
        Object.assign(row, resources(row.input, row.output));
        for (const key of Object.keys(totals)) totals[key] += row[key];
        daily.push({ day: new Date(now.getTime() - offset * 86400000).toISOString().slice(0, 10), ...row });
        elapsed += w;
    }
    return { days, totals, daily, agent_tokens: {} };
}
