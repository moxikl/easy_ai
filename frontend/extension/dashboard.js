import { defaults, history, queueExisting, syncCommunity } from './history';
const api = globalThis.browser ?? globalThis.chrome;
const $ = (s) => document.querySelector(s);
const form = $('form');
const metrics = {
    count: 'Prompts',
    input: 'Input tokens',
    output: 'Estimated output tokens',
    energy: 'Energy · Wh',
    water: 'Water · L',
    cost: 'Electricity · €',
    price: 'API estimate · €',
    hours: 'Manual equivalent · h',
};
const fmt = (n) => n.toLocaleString('en', { maximumSignificantDigits: 4 });
const date = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const key = (d) => new Date(d).toLocaleDateString('en-CA');
function node(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
}
for (const [id, title] of Object.entries(metrics)) $('#metric').add(new Option(title, id));
let selection = null,
    prefs = defaults,
    records = [];
const dark = matchMedia('(prefers-color-scheme:dark)');
function draw() {
    document.documentElement.dataset.theme =
        prefs.theme === 'system' ? (dark.matches ? 'dark' : 'light') : prefs.theme;
    const metric = $('#metric').value,
        days = Number($('#period').value);
    const buckets = new Map();
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        buckets.set(key(d), { at: d.getTime(), rows: [] });
    }
    for (const row of records) buckets.get(key(row.at))?.rows.push(row);
    const all = [...buckets.values()].flatMap((b) => b.rows);
    const sum = (rows, m) =>
        rows.reduce((s, r) => {
            if (m === 'count') return s + 1;
            if (m === 'hours') return s + prefs.minutes / 60;
            if (m === 'price')
                return s + ((r.input || 0) * prefs.inputRate + (r.output || 0) * prefs.outputRate) / 1e6;
            return s + (r[m] || 0);
        }, 0);
    const available = (m, rows) =>
        m === 'count' ||
        (m === 'hours'
            ? prefs.minutes > 0
            : rows.some((r) => r.input !== undefined) &&
              (m !== 'price' || prefs.inputRate + prefs.outputRate > 0));
    const display = (m, rows) => (available(m, rows) ? fmt(sum(rows, m)) : '—');
    $('#total').textContent = display(metric, all);
    const bars = $('#bars');
    bars.replaceChildren();
    const max = Math.max(1e-12, ...[...buckets.values()].map((b) => sum(b.rows, metric)));
    for (const [id, b] of buckets) {
        const btn = node('button', '');
        btn.title = date(b.at) + ' · ' + display(metric, b.rows) + ' ' + metrics[metric];
        btn.setAttribute('aria-label', btn.title);
        btn.setAttribute('aria-pressed', String(selection === id));
        const bar = node('i', '');
        bar.style.height = (100 * sum(b.rows, metric)) / max + '%';
        btn.append(bar);
        btn.onclick = () => {
            selection = id;
            draw();
        };
        bars.append(btn);
    }
    $('#first').textContent = date(buckets.values().next().value.at);
    const rows = selection ? buckets.get(selection)?.rows || [] : all;
    $('#totals').replaceChildren(
        ...Object.entries(metrics).map(([m, title]) => {
            const el = node('div', title);
            el.append(node('strong', display(m, rows)));
            return el;
        }),
    );
    const groups = new Map();
    const groupBy = $('#group').value;
    for (const row of rows) {
        const name = row[groupBy]?.replaceAll('_', ' ').toLowerCase() || 'Unclassified';
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(row);
    }
    $('#breakdown').hidden = !rows.some((r) => r.topic || r.site);
    const ranked = [...groups].sort((a, b) => sum(b[1], metric) - sum(a[1], metric));
    $('#groups').replaceChildren(
        ...ranked.map(([name, items]) => {
            const line = node('div', '');
            const meter = document.createElement('meter');
            meter.min = 0;
            meter.max = Math.max(1e-12, sum(rows, metric));
            meter.value = sum(items, metric);
            meter.setAttribute('aria-label', name);
            line.append(
                node('span', name),
                meter,
                node('strong', display(metric, items) + ' ' + metrics[metric]),
            );
            return line;
        }),
    );
    $('#heading').textContent = selection ? 'Prompts · ' + date(buckets.get(selection).at) : 'Recent prompts';
    $('#reset').hidden = !selection;
    $('#coverage').textContent = rows.length
        ? rows.filter((r) => r.input !== undefined).length +
          ' of ' +
          rows.length +
          ' prompts have resource estimates.'
        : prefs.collect
          ? 'No submissions in this period.'
          : 'Enable local history below to start collecting.';
    $('#entries').replaceChildren(
        ...rows
            .slice()
            .sort((a, b) => b.at - a.at)
            .slice(0, 100)
            .map((r) => {
                const el = node(
                    'article',
                    [
                        new Date(r.at).toLocaleString(),
                        r.site,
                        r.topic?.toLowerCase().replaceAll('_', ' '),
                        r.input !== undefined ? fmt(r.input + r.output) + ' estimated tokens' : null,
                    ]
                        .filter(Boolean)
                        .join(' · '),
                );
                if (r.text) el.append(node('p', r.text));
                return el;
            }),
    );
}
async function refresh() {
    await history((p, entries) => {
        prefs = p;
        records = entries.map((e) => e[1]);
    });
    for (const [name, value] of Object.entries(prefs)) {
        const el = form.elements[name];
        if (!el) continue;
        if (el.type === 'checkbox') el.checked = value;
        else el.value = value;
    }
    $('#include-existing').disabled = !prefs.share;
    draw();
}
function report(e) {
    $('#error').textContent = 'Could not update local history. ' + e.message;
}
form.onchange = async (e) => {
    const el = e.target;
    if (!el.reportValidity()) return;
    try {
        await history(async (p) => {
            const value =
                el.type === 'checkbox'
                    ? el.checked
                    : typeof defaults[el.name] === 'number'
                      ? Number(el.value)
                      : el.value;
            await api.storage.local.set({ preferences: { ...p, [el.name]: value } });
            if (el.name === 'share' && !value) {
                const keys = Object.keys(await api.storage.local.get(null)).filter((k) =>
                    k.startsWith('share:'),
                );
                await api.storage.local.remove(keys);
            }
        });
        await refresh();
    } catch (err) {
        report(err);
    }
};
$('#clear').onclick = async () => {
    if (confirm('Delete all EasyAI history stored in this browser?')) {
        await history((p, entries) => api.storage.local.remove(entries.map((e) => e[0])));
        await refresh();
    }
};
$('#reset').onclick = () => {
    selection = null;
    draw();
};
$('#period').onchange = () => {
    selection = null;
    draw();
};
$('#metric').onchange = draw;
$('#group').onchange = draw;
dark.onchange = draw;
api.storage.onChanged.addListener((changes) => {
    if (Object.keys(changes).some((k) => k.startsWith('event:') || k === 'preferences'))
        refresh().catch(report);
});
refresh().catch(report);

$('#include-existing').onclick = async () => {
    try {
        const count = await queueExisting();
        $('#upload-status').textContent = count
            ? count + ' saved estimates queued. Duplicate submissions count once.'
            : 'No saved estimates to contribute.';
        await syncCommunity();
    } catch (err) {
        report(err);
    }
};
