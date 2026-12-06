import { readKey } from './jev-key.js';
import { number, scaleCeiling } from '../src/shared/impactScale.js';
import { hostPatterns, sites, siteKey } from './sites.js';

import { history, setPreference, syncCommunity, requestImpactAccess } from './history.js';

const extension = globalThis.browser ?? globalThis.chrome;

async function initialize() {
    const settings = await extension.storage.local.get(Object.keys(sites).map(siteKey));
    for (const [host, site] of Object.entries(sites)) {
        const label = document.createElement('label');
        label.textContent = site.name;
        const key = siteKey(host);
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = settings[key] === true;
        input.addEventListener('change', async () => {
            input.disabled = true;
            const enabled = input.checked;
            const notice = document.querySelector('#notice');
            try {
                if (enabled) {
                    const origins = hostPatterns(['https://' + host, EASYAI_API_URL, EASYAI_REVIEW_URL]);
                    if (!(await extension.permissions.request({ origins }))) {
                        input.checked = false;
                        notice.textContent = 'Access was declined. ' + site.name + ' is still off.';
                        return;
                    }
                }
                await extension.storage.local.set({ [key]: enabled });
                notice.textContent = enabled
                    ? 'Enabled. Refresh an already open chat if the score button is missing.'
                    : 'Inline analysis is off for ' + site.name + '.';
            } catch (error) {
                input.checked = !enabled;
                notice.textContent = 'Could not change ' + site.name + '. ' + error.message;
            } finally {
                input.disabled = false;
            }
        });
        label.append(input);
        document.querySelector('#sites').append(label);
    }
}
const dark = matchMedia('(prefers-color-scheme: dark)');
const syncButton = document.querySelector('#sync-impact');
const syncLabel = syncButton.querySelector('span');
const syncStatus = document.querySelector('#sync-status');

async function refreshHome() {
    await history((prefs, entries) => {
        document.documentElement.dataset.theme =
            prefs.theme === 'system' ? (dark.matches ? 'dark' : 'light') : prefs.theme;
        for (const name of ['collect', 'text', 'share']) {
            const input = document.getElementById(name);
            input.disabled = name === 'text' && !prefs.collect;
            input.checked = prefs[name];
        }
        syncButton.hidden = !prefs.share;
        syncStatus.hidden = !prefs.share;
        if (!prefs.share) syncStatus.textContent = '';
        const days = new Map();
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            days.set(d.toDateString(), 0);
        }
        for (const [, row] of entries) {
            const day = new Date(row.at).toDateString();
            if (days.has(day)) days.set(day, days.get(day) + 1);
        }
        const counts = [...days.values()];
        document.querySelector('#count').textContent = number(counts.reduce((a, b) => a + b, 0));
        const ceiling = scaleCeiling(Math.max(...counts));
        const chart = document.querySelector('#week-bars');
        chart.setAttribute('aria-label', [...days].map(([day, count]) => day + ' · ' + count).join(', '));
        chart.replaceChildren(
            ...counts.map((count) => {
                const bar = document.createElement('i');
                bar.style.height = (ceiling ? (100 * count) / ceiling : 0) + '%';
                bar.title = count + (count === 1 ? ' prompt' : ' prompts');
                return bar;
            }),
        );
    });
}
syncButton.onclick = async () => {
    syncButton.disabled = true;
    syncLabel.textContent = 'Syncing…';
    syncStatus.textContent = '';
    try {
        await requestImpactAccess();
        await syncCommunity();
        const pending = Object.keys(await extension.storage.local.get(null)).filter(key => key.startsWith('share:')).length;
        syncStatus.textContent = pending
            ? `${pending} ${pending === 1 ? 'estimate' : 'estimates'} queued. Try syncing again.`
            : 'No pending estimates. Reload any open analyzer tab to enable website reports.';
    } catch (error) {
        syncStatus.textContent = error.message || 'Could not sync. Try again.';
    } finally {
        syncButton.disabled = false;
        syncLabel.textContent = 'Sync now';
    }
};
function report() {
    document.querySelector('#notice').textContent =
        'Could not load or save settings. Reopen EasyAI and try again.';
}
for (const name of ['collect', 'text', 'share']) {
    document.getElementById(name).onchange = async (e) => {
        e.target.disabled = true;
        try {
            await setPreference(name, e.target.checked);
        } catch {
            report();
        }
        await refreshHome().catch(report);
    };
}
extension.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && Object.keys(changes).some((k) => k === 'preferences' || k.startsWith('event:')))
        refreshHome().catch(report);
});
dark.onchange = () => refreshHome().catch(report);
initialize().catch(report);
refreshHome().catch(report);

readKey().then(key => {
    if (key) document.querySelector('#jev-link-label').textContent = 'Manage key ↗';
}).catch(() => {});
