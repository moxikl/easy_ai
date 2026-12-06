import assert from 'node:assert/strict';
import test from 'node:test';
import { demoImpact } from '../src/features/impact/demoImpact.js';

test('every period reads the same daily ledger across a year boundary', () => {
    const today = new Date('2027-01-03T00:01:00Z');
    const month = demoImpact(30, today);
    assert.equal(month.totals.input + month.totals.output, 100_000);
    assert.equal(month.totals.prompts, 200);
    assert.deepEqual(demoImpact(7, today).daily, month.daily.slice(-7));
    assert.deepEqual(demoImpact(365, today).totals, month.totals);
    for (const [key, total] of Object.entries(month.totals)) {
        assert.equal(month.daily.reduce((sum, day) => sum + day[key], 0), total);
    }
});
