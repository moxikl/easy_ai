import assert from 'node:assert/strict';
import test from 'node:test';
import { hostPatterns } from '../extension/sites.js';

test('local API and review ports share one Firefox host permission', () => {
    const urls = ['https://chatgpt.com', 'http://127.0.0.1:4918/api', 'http://127.0.0.1:8000/review'];
    const expected = ['https://chatgpt.com/*', 'http://127.0.0.1/*'];
    assert.deepEqual(hostPatterns(urls), expected);
    assert.deepEqual(hostPatterns(urls.map(url => new URL(url))), expected);
});

test('a separate review service keeps its own host permission', () => {
    assert.deepEqual(hostPatterns(['https://claude.ai', 'https://api.example/api', 'https://review.example/v1']), [
        'https://claude.ai/*', 'https://api.example/*', 'https://review.example/*',
    ]);
});
