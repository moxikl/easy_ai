import { siteKey } from './sites.js';
import { resources, validTokens } from '../src/resourceProfile.js';
const api = globalThis.browser ?? globalThis.chrome;
export const defaults = {
    collect: false,
    share: false,
    site: false,
    topic: false,
    text: false,
    days: 30,
    theme: 'system',
    minutes: 0,
    inputRate: 0,
    outputRate: 0,
};
export const getPrefs = async () => ({
    ...defaults,
    ...(await api.storage.local.get('preferences')).preferences,
});
export const dayMs = 86400000;
export async function history(action) {
    return navigator.locks.request('easyai-history', async () => {
        const p = await getPrefs();
        const all = await api.storage.local.get(null);
        const entries = [];
        const remove = [];
        for (const [key, row] of Object.entries(all)) {
            if (!key.startsWith('event:')) continue;
            if (row.at < Date.now() - p.days * dayMs) remove.push(key);
            else {
                const estimates = validTokens(row.input) && validTokens(row.output)
                    ? resources(row.input, row.output) : {};
                entries.push([key, { ...row, ...estimates }]);
            }
        }
        if (remove.length) await api.storage.local.remove(remove);
        return action(p, entries);
    });
}
const impactOrigins = [
    ...new Set(
        [EASYAI_COMMUNITY_URL, EASYAI_SITE_ORIGIN].map((value) => {
            const url = new URL(value);
            return url.protocol + '//' + url.hostname + '/*';
        }),
    ),
];
const impactAccess = { origins: impactOrigins };
if (api.runtime.getManifest().browser_specific_settings?.gecko) {
    impactAccess.data_collection = ['technicalAndInteraction'];
}

export async function requestImpactAccess() {
    if (!(await api.permissions.request(impactAccess))) {
        throw new Error('Allow community usage sharing and access to the Impact site to send estimates.');
    }
}

export async function setPreference(name, value) {
    if (name === 'share' && value) await requestImpactAccess();
    return history(async (prefs) => {
        await api.storage.local.set({ preferences: { ...prefs, [name]: value } });
        if (name === 'share' && !value) {
            const queued = Object.keys(await api.storage.local.get(null)).filter((k) =>
                k.startsWith('share:'),
            );
            if (queued.length) await api.storage.local.remove(queued);
        }
    });
}
function measurements(a) {
    if (!a || !validTokens(a.tokens_in) || !validTokens(a.tokens_out)) return null;
    const { energy, water, cost } = resources(a.tokens_in, a.tokens_out);
    return { input: a.tokens_in, output: a.tokens_out, energy, water, cost };
}
export async function saveSubmission(message, hostname) {
    const key = 'event:' + message.id;
    const initial = await getPrefs();
    if (!(await api.storage.local.get(siteKey(hostname)))[siteKey(hostname)]) return;
    let data = message.analysis;
    const row = { at: Date.now() };
    const receipt = { at: row.at, collect: initial.collect, share: initial.share };
    if (initial.collect) {
        await history(async (p) => {
            if (!p.collect) return;
            if (initial.site && p.site) row.site = hostname;
            if (initial.text && p.text) row.text = message.prompt.slice(0, 12000);
            await api.storage.local.set({ [key]: row });
        });
    }
    if (!measurements(data)) {
        try {
            const response = await fetch(EASYAI_API_URL + '/analyze', {
                method: 'POST',
                credentials: 'omit',
                referrerPolicy: 'no-referrer',
                redirect: 'error',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt: message.prompt }),
                signal: AbortSignal.timeout(20000),
            });
            if (!response.ok) return receipt;
            data = await response.json();
        } catch {
            return receipt;
        }
    }
    const values = measurements(data);
    if (!values) return receipt;
    await history(async (p) => {
        if (initial.collect && p.collect && (await api.storage.local.get(key))[key]) {
            if (initial.topic && p.topic) row.topic = data.task_type;
            await api.storage.local.set({ [key]: { ...row, ...values } });
        }
        if (initial.share && p.share) {
            await api.storage.local.set({
                ['share:' + message.id]: {
                    id: message.id,
                    day: new Date(row.at).toISOString().slice(0, 10),
                    ...values,
                },
            });
        }
    });
    if (initial.share) syncCommunity().catch(() => {});
    return { ...receipt, forecast: { tokens_in: values.input, tokens_out: values.output } };
}

export async function saveCountedReply(id, receipt, counts, hostname) {
    const key = 'event:' + id;
    const values = measurements(counts);
    const queued = await history(async (prefs) => {
        if (!(await api.storage.local.get(siteKey(hostname)))[siteKey(hostname)]) return false;
        const row = (await api.storage.local.get(key))[key];
        const writes = {};
        if (receipt.collect && prefs.collect && row) {
            writes[key] = { ...row, ...values, replyCounted: true };
        }
        if (receipt.share && prefs.share) {
            writes['share:' + id] = {
                id, day: new Date(receipt.at).toISOString().slice(0, 10), ...values, reply_counted: true,
            };
        }
        if (Object.keys(writes).length) await api.storage.local.set(writes);
        return Boolean(writes['share:' + id]);
    });
    if (queued) syncCommunity().catch(() => {});
}

export async function shareWebsiteReport(receipt) {
    if (!receipt || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(receipt.id)) return 'failed';
    const values = measurements(receipt.analysis);
    if (!values) return 'failed';
    const key = 'share:' + receipt.id;
    return navigator.locks.request('easyai-community-upload', async () => {
        const queued = await history(async (prefs) => {
            if (!prefs.share) return false;
            const previous = (await api.storage.local.get(key))[key];
            const day = previous?.day || receipt.day || new Date().toISOString().slice(0, 10);
            await api.storage.local.set({ [key]: { id: receipt.id, day, ...values } });
            return true;
        });
        return queued ? deliverReceipt(key) : 'off';
    });
}

// The caller holds the upload lock. Only the API's 204 acknowledges this receipt.
async function deliverReceipt(key) {
    const row = await history(async (prefs) => {
        if (!prefs.share || !(await api.permissions.contains(impactAccess))) {
            const queued = Object.keys(await api.storage.local.get(null)).filter(k => k.startsWith('share:'));
            if (queued.length) await api.storage.local.remove(queued);
            return null;
        }
        return (await api.storage.local.get(key))[key];
    });
    if (row === null) return 'off';
    if (!row) return 'failed';

    let response;
    try {
        response = await fetch(EASYAI_COMMUNITY_URL + '/community/contributions', {
            method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(row), signal: AbortSignal.timeout(8000),
        });
    } catch {
        // Keep the receipt for the next sync.
    }
    if (response?.status !== 204 && response?.status !== 422) {
        return (await api.storage.local.get(key))[key] ? 'queued' : 'off';
    }
    await history(async () => {
        const current = (await api.storage.local.get(key))[key];
        // Remove only the version we posted. A revised count can arrive during fetch.
        if (current && current.day === row.day && current.input === row.input &&
            current.output === row.output && current.reply_counted === row.reply_counted) {
            await api.storage.local.remove(key);
        }
    });
    return response.status === 204 ? 'sent' : 'failed';
}

export async function syncCommunity() {
    return navigator.locks.request('easyai-community-upload', async () => {
        const keys = Object.keys(await api.storage.local.get(null)).filter(k => k.startsWith('share:'));
        for (const key of keys) {
            const status = await deliverReceipt(key);
            if (status === 'off' || status === 'queued') break;
            if (status === 'failed') throw new Error('Rejected usage estimate');
        }
    });
}

export async function queueExisting() {
    return history(async (p, entries) => {
        if (!p.share) return 0;
        const batch = {};
        for (const [key, row] of entries) {
            const { input, output, energy, water, cost } = row;
            if (![input, output, energy, water, cost].every(Number.isFinite)) continue;
            const id = key.slice('event:'.length);
            batch['share:' + id] = {
                id,
                day: new Date(row.at).toISOString().slice(0, 10),
                ...(row.replyCounted && { reply_counted: true }),
                input,
                output,
                energy,
                water,
                cost,
            };
        }
        await api.storage.local.set(batch);
        return Object.keys(batch).length;
    });
}
