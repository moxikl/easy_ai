import test from 'node:test';
import assert from 'node:assert/strict';
import { forestScale } from '../src/features/impact/forestScale.js';

test('forest scenes change with actual tree equivalents', () => {
    for (const [trees, scene] of [
        [0, 'empty'],
        [0.01, 'tree'],
        [1, 'tree'],
        [2, 'grove'],
        [100, 'grove'],
        [101, 'woodland'],
        [9999, 'woodland'],
        [10_000, 'forest'],
        [100_000, 'forest'],
        [400_000, 'region'],
        [4_000_000, 'country'],
        [1e12, 'continent'],
    ])
        assert.equal(forestScale(trees).scene, scene, String(trees));
    assert.equal(forestScale(100_000).km2, 2.5);
});

test('named maps use geographic area and scale through a whole continent', () => {
    const grove = forestScale(61_200_000);
    assert.equal(grove.reference.name, 'Luxembourg');
    assert.equal(Math.round((grove.km2 / grove.reference.km2) * 1000) / 10, 59.2);
    const australia = forestScale(7_688_287 * 40_000);
    assert.equal(australia.scene, 'continent');
    assert.equal(australia.km2, australia.reference.km2);
});
