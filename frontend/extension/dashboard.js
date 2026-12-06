import { number, fullNumber, energy, water, cost, carbon, scaleCeiling } from '../src/shared/impactScale.js';
import { defaults, history, setPreference, queueExisting, syncCommunity } from './history.js';
const api = globalThis.browser ?? globalThis.chrome;
const $ = (s) => document.querySelector(s);
const form = $('form');
$('#impact-link').href = EASYAI_SITE_ORIGIN + '/community';
const metrics = {
    count: 'Prompts',
    input: 'Input tokens',
    output: 'Reply tokens',
    energy: 'Energy',
    water: 'Cooling water',
    co2_kg: 'CO₂ from electricity',
    searches_2009: 'Google searches (2009 energy equivalent)',
    cost: 'Electricity cost',
    price: 'API cost estimate',
    hours: 'Manual equivalent',
};
const formatters = { energy, water, cost, co2_kg: carbon, price: cost, hours: (n) => number(n) + ' h' };
const formatted = (value, metric) => (formatters[metric] ?? number)(value);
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
let visibleEntries = 50;
const filterFields = ['site', 'topic'];
function syncFilters() {
    for (const field of filterFields) {
        const select = $('#filter-' + field);
        const previous = select.value;
        const values = [...new Set(records.map((r) => r[field]).filter(Boolean))].sort();
        select.length = 1;
        for (const v of values) select.add(new Option(v.replaceAll('_', ' '), v));
        if (values.length && records.some((r) => !r[field]))
            select.add(new Option('Not recorded', '__missing'));
        if ([...select.options].some((o) => o.value === previous)) select.value = previous;
        select.disabled = !values.length;
    }
}
function showView() {
    const settings = location.hash === '#settings';
    $('#activity').hidden = settings;
    $('#settings').hidden = !settings;
    for (const a of document.querySelectorAll('nav a')) {
        if (a.hash === (settings ? '#settings' : '#activity')) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
    }
}
window.addEventListener('hashchange', showView);
showView();
const dark = matchMedia('(prefers-color-scheme:dark)');
function draw() {
    document.documentElement.dataset.theme =
        prefs.theme === 'system' ? (dark.matches ? 'dark' : 'light') : prefs.theme;
    const metric = $('#metric').value;
    const period = $('#period').value;
    const oldest = records.reduce((t, r) => Math.min(t, r.at), Date.now());
    const first = new Date();
    if (period === 'all') {
        first.setDate(first.getDate() - 6);
        first.setTime(Math.min(first.getTime(), oldest));
    } else first.setDate(first.getDate() - Number(period) + 1);
    first.setHours(0, 0, 0, 0);
    $('#history-status').textContent =
        (prefs.collect ? 'Local history on' : 'Local history off') +
        ' · ' +
        records.length.toLocaleString() +
        ' saved in this browser' +
        (prefs.share ? ' · Community sharing on' : ' · Community sharing off');
    const buckets = new Map();
    for (const d = new Date(first); d <= Date.now(); d.setDate(d.getDate() + 1)) {
        buckets.set(key(d), { at: d.getTime(), rows: [] });
    }
    const filters = filterFields.map((field) => [field, $('#filter-' + field).value]);
    for (const row of records) {
        if (filters.every(([field, value]) => !value || (row[field] || '__missing') === value))
            buckets.get(key(row.at))?.rows.push(row);
    }
    if (!buckets.has(selection)) selection = null;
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
    const display = (m, rows) => (available(m, rows) ? formatted(sum(rows, m), m) : '—');
    $('#total').textContent = display(metric, all);
    $('#total').title = available(metric, all) ? fullNumber(sum(all, metric)) + ({ energy: ' Wh', water: ' L', co2_kg: ' kg CO₂', searches_2009: ' search equivalents', cost: ' €', price: ' €', hours: ' h' }[metric] || '') : '';
    const bars = $('#bars');
    bars.replaceChildren();
    const max = scaleCeiling(Math.max(0, ...[...buckets.values()].map((b) => sum(b.rows, metric))));
    $('#chart-limit').textContent = formatted(max, metric);
    for (const [id, b] of buckets) {
        const btn = node('button', '');
        btn.title = date(b.at) + ' · ' + display(metric, b.rows) + ' ' + metrics[metric];
        btn.setAttribute('aria-label', btn.title);
        btn.setAttribute('aria-pressed', String(selection === id));
        const amount = sum(b.rows, metric);
        if (amount > 0) {
            const bar = node('i', '');
            bar.style.height = (100 * amount) / max + '%';
            btn.append(bar);
        }
        btn.onclick = () => {
            selection = selection === id ? null : id;
            visibleEntries = 50;
            draw();
            const index = [...buckets.keys()].indexOf(id);
            bars.children[index].focus({ preventScroll: true });
        };
        bars.append(btn);
    }
    $('#first').textContent = date(buckets.values().next().value.at);
    const rows = selection ? buckets.get(selection)?.rows || [] : all;
    $('#selected-day').textContent = selection
        ? date(buckets.get(selection).at) + ' · ' + display(metric, rows) + ' ' + metrics[metric]
        : 'Select a day to explore its prompts and estimates.';
    $('#totals').replaceChildren(
        ...Object.entries(metrics).map(([m, title]) => {
            const el = node('button', title);
            el.setAttribute('aria-pressed', String(m === metric));
            el.onclick = () => {
                $('#metric').value = m;
                draw();
                $('#totals button[aria-pressed="true"]').focus({ preventScroll: true });
            };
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
            meter.max = sum(rows, metric) || 1;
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
          ? 'No submissions for this selection.'
          : 'Local history is off. Open Privacy & settings to record future submissions.';
    $('#more').hidden = rows.length <= visibleEntries;
    $('#entries').replaceChildren(
        ...rows
            .slice()
            .sort((a, b) => b.at - a.at)
            .slice(0, visibleEntries)
            .map((r) => {
                const el = node(
                    'article',
                    [
                        new Date(r.at).toLocaleString(),
                        r.site,
                        r.topic?.toLowerCase().replaceAll('_', ' '),
                        r.input !== undefined ? (r.input + r.output).toLocaleString() + (r.replyCounted ? ' tokens · reply counted' : ' tokens · predicted reply') : null,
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
    for (const name of ['site', 'text', 'topic']) form.elements[name].disabled = !prefs.collect;
    syncFilters();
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
        const value =
            el.type === 'checkbox'
                ? el.checked
                : typeof defaults[el.name] === 'number'
                  ? Number(el.value)
                  : el.value;
        await setPreference(el.name, value);
        await refresh();
    } catch (err) {
        await refresh();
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
for (const selector of ['#period', '#filter-site', '#filter-topic'])
    $(selector).onchange = () => {
        visibleEntries = 50;
        selection = null;
        draw();
    };
$('#more').onclick = () => {
    visibleEntries += 50;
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
