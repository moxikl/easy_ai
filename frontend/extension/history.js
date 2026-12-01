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
            else entries.push([key, row]);
        }
        if (remove.length) await api.storage.local.remove(remove);
        return action(p, entries);
    });
}
function measurements(a) {
    if (
        !a ||
        !['tokens_in', 'tokens_out', 'ewk_wh', 'water_liters', 'costs_euro'].every(
            (k) => Number.isFinite(a[k]) && a[k] >= 0,
        )
    )
        return null;
    return {
        input: a.tokens_in,
        output: a.tokens_out,
        energy: a.ewk_wh,
        water: a.water_liters,
        cost: a.costs_euro,
    };
}
export async function saveSubmission(message, hostname) {
    const key = 'event:' + message.id;
    const initial = await getPrefs();
    if (
        (!initial.collect && !initial.share) ||
        !(await api.storage.local.get('enabled:' + hostname))['enabled:' + hostname]
    )
        return;
    let data = message.analysis;
    const row = { at: Date.now() };
    if (initial.collect) {
        await history(async (p) => {
            if (!p.collect) return;
            if (initial.site && p.site) row.site = hostname;
            if (initial.text && p.text) row.text = message.prompt.slice(0, 12000);
            await api.storage.local.set({ [key]: row });
        });
    }
    if (!measurements(data)) {
        const response = await fetch(EASYAI_API_URL + '/analyze', {
            method: 'POST',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: message.prompt }),
            signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) return;
        data = await response.json();
    }
    const values = measurements(data);
    if (!values) return;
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
    if (initial.share) await syncCommunity();
}

export async function syncCommunity() {
    return navigator.locks.request('easyai-community-upload', async () => {
        const all = await api.storage.local.get(null);
        const keys = Object.keys(all).filter((k) => k.startsWith('share:'));
        for (const key of keys) {
            if (!(await getPrefs()).share) {
                await api.storage.local.remove(keys);
                return;
            }
            const response = await fetch(EASYAI_API_URL + '/community/contributions', {
                method: 'POST',
                credentials: 'omit',
                referrerPolicy: 'no-referrer',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(all[key]),
                signal: AbortSignal.timeout(8000),
            });
            if (!response.ok && response.status !== 422) return;
            await api.storage.local.remove(key);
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
