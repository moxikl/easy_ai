import assert from 'node:assert/strict';
import test from 'node:test';
import { comparison, energy, number, scaleCeiling, treeTime, water } from '../src/shared/impactScale.js';
import { demoImpact } from '../src/features/impact/demoImpact.js';

test('one token and 100 trillion tokens use distinct, readable comparisons', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    for (const [tokens, wet, electric] of [
        [1, 'spoon', 'lamp'],
        [1e14, 'pool', 'station'],
    ]) {
        const { totals } = demoImpact(30, now, tokens);
        assert.equal(totals.input + totals.output, tokens);
        assert.equal(comparison(totals.water, 'water').id, wet);
        assert.equal(comparison(totals.energy, 'energy').id, electric);
        assert.equal(totals.prompts, Math.max(1, Math.round(tokens / 500)));
    }
    assert.equal(water(0.00034775), '0.348 mL');
    assert.equal(energy(0.321), '0.321 Wh');
    assert.equal(number(1e14), '100T');
    assert.equal(treeTime(0.000126474 / 60).label, 'minutes');
});

test('each threshold selects its new reference at one whole unit', () => {
    for (const [kind, steps] of Object.entries({
        water: [
            [0.25, 'glass'],
            [150, 'tub'],
            [2.5e6, 'pool'],
            [1e11, 'reservoir'],
        ],
        energy: [
            [15, 'phone'],
            [60e3, 'car'],
            [2e6, 'turbine'],
            [24e9, 'station'],
        ],
    })) {
        for (const [value, id] of steps) {
            assert.notEqual(comparison(value * 0.99999, kind).id, id);
            const ref = comparison(value, kind);
            assert.equal(ref.id, id);
            assert.equal(ref.count, 1);
            assert.equal(ref.limit, 1);
        }
    }
});

test('rulers cover positive values across the range and give zero its own state', () => {
    assert.equal(scaleCeiling(0), 0);
    for (let exponent = -12; exponent <= 15; exponent++) {
        for (const n of [1, 1.01, 2, 4.99, 5, 5.01, 9.99]) {
            const value = n * 10 ** exponent;
            const limit = scaleCeiling(value);
            assert.ok(limit >= value && limit <= 2.5 * value);
        }
    }
});
