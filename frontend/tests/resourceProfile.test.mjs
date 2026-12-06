import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { estimateAnalysis, resources } from '../src/shared/resourceProfile.js';
import { resourceMetrics } from '../src/shared/impactScale.js';

test('web, extension and demo estimates match the reference cases in base units', () => {
    const cases = JSON.parse(readFileSync(new URL('../../tests/resource_cases.json', import.meta.url)));
    for (const { input, output, ...expected } of cases) {
        const impact = resources(input, output);
        for (const [key, value] of Object.entries(expected)) {
            assert.ok(Math.abs(impact[key] - value) < 1e-12, key);
        }
    }
});

test('legacy receipts use stored token counts and an explicit zero-length reply is respected', () => {
    const old = { tokens_in: 100, tokens_out: 500, water_liters: 4.5, ewk_wh: 4.6667 };
    const updated = estimateAnalysis(old);
    assert.ok(Math.abs(updated.water_liters - 0.00034775) < 1e-12);
    assert.deepEqual(resourceMetrics(updated).at(-1), ['Google searches (2009 energy equivalent)', '≈ 1.07']);
    assert.equal(estimateAnalysis(old, 0).total_tokens, 100);
    assert.throws(() => estimateAnalysis({ tokens_in: 3 }));
});
