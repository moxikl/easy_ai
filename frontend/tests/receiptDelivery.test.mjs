import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const state = {};
let permitted, requests, respond;
const locks = new Map();
Object.defineProperty(navigator, 'locks', { configurable: true, value: {
    request(name, action) {
        const run = (locks.get(name) || Promise.resolve()).then(action);
        locks.set(name, run.catch(() => {}));
        return run;
    },
} });
globalThis.EASYAI_SITE_ORIGIN = globalThis.EASYAI_COMMUNITY_URL = 'https://example.test';
globalThis.browser = {
    runtime: { getManifest: () => ({}) },
    permissions: { contains: async () => permitted },
    storage: { local: {
        get: async key => structuredClone(key === null ? state : { [key]: state[key] }),
        set: async fields => Object.assign(state, structuredClone(fields)),
        remove: async keys => { for (const key of [].concat(keys)) delete state[key]; },
    } },
};
const { shareWebsiteReport, syncCommunity } = await import('../extension/history.js');
const receipt = { id: '3661ae41-a440-498a-bc28-6b1f94070005', day: '2026-01-01',
    analysis: { tokens_in: 3, tokens_out: 7 } };
const key = 'share:' + receipt.id;

beforeEach(() => {
    for (const key of Object.keys(state)) delete state[key];
    state.preferences = { share: true };
    requests = [];
    permitted = true;
    respond = () => ({ status: 204 });
    globalThis.fetch = async (_, options) => {
        requests.push(JSON.parse(options.body));
        return respond();
    };
});

test('revoked permission clears the queue without acknowledging delivery', async () => {
    permitted = false;
    assert.equal(await shareWebsiteReport(receipt), 'off');
    assert.equal(requests.length, 0);
    assert.equal(state[key], undefined);
});

test('only a 204 acknowledges a report; network errors and a 200 fallback page are retryable', async () => {
    respond = () => { throw new Error('offline'); };
    assert.equal(await shareWebsiteReport(receipt), 'queued');
    respond = () => ({ status: 200 });
    assert.equal(await shareWebsiteReport(receipt), 'queued');
    assert.equal(state[key].day, receipt.day);
    respond = () => ({ status: 204 });
    assert.equal(await shareWebsiteReport(receipt), 'sent');
    assert.equal(state[key], undefined);
    assert.deepEqual(requests[0], requests.at(-1));
});

test('rejection is reported and an updated forecast survives an older acknowledgment', async () => {
    respond = () => ({ status: 422 });
    assert.equal(await shareWebsiteReport(receipt), 'failed');
    assert.equal(state[key], undefined);
    respond = () => {
        state[key] = { ...state[key], output: 12, reply_counted: true };
        return { status: 204 };
    };
    assert.equal(await shareWebsiteReport(receipt), 'sent');
    assert.equal(state[key].output, 12);
    respond = () => ({ status: 204 });
    await syncCommunity();
    assert.equal(state[key], undefined);
    assert.equal(requests.at(-1).reply_counted, true);
});
