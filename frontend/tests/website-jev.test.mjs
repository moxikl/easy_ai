import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveKeySource } from '../src/app/website-jev.js';

test('select the configured extension or the existing website key', async () => {
    const doc = globalThis.document = new EventTarget();
    doc.documentElement = { dataset: {} };
    let saved = 'test-key';
    globalThis.sessionStorage = { getItem: () => saved };
    globalThis.localStorage = { getItem: () => null };
    assert.equal(await resolveKeySource(), 'website');
    doc.documentElement.dataset.easyaiJev = '1';
    let reply = { result: false };
    doc.addEventListener('easyai:jev', event => {
        const request = JSON.parse(event.detail);
        assert.deepEqual(Object.keys(request).sort(), ['id', 'type']);
        doc.dispatchEvent(new CustomEvent('easyai:jev-result', {
            detail: JSON.stringify({ ...reply, id: request.id }),
        }));
    });
    assert.equal(await resolveKeySource(), 'website');
    reply = { error: 'Extension disconnected' };
    assert.equal(await resolveKeySource(), 'website');
    reply = { result: true };
    assert.equal(await resolveKeySource(), 'extension');
    saved = null;
    reply = { result: false };
    assert.equal(await resolveKeySource(), null);
});
