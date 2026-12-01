import { history, saveSubmission, syncCommunity } from './history';
import { analyzePrompt } from '../src/analysis-client';
import { sites, siteKey } from './sites';

const extension = globalThis.browser ?? globalThis.chrome;

const pending = new Map();

extension.runtime.onMessage.addListener((message, sender, respond) => {
    if (!sender.tab || sender.frameId !== 0 || !sender.url) return false;
    const { hostname, protocol } = new URL(sender.url);
    if (protocol !== 'https:' || !Object.hasOwn(sites, hostname)) return false;
    if (message.type === 'submitted') {
        saveSubmission(message, hostname).then(
            () => respond({ ok: true }),
            () => respond({ error: true }),
        );
        return true;
    }
    const id = sender.tab.id;
    if (message.type === 'cancel') {
        pending.get(id)?.abort();
        return false;
    }
    if (message.type !== 'analyze' || typeof message.prompt !== 'string' || !message.prompt.trim())
        return false;
    pending.get(id)?.abort();
    const controller = new AbortController();
    pending.set(id, controller);
    const timeout = setTimeout(() => controller.abort(), 28000);
    const run = async () => {
        const key = siteKey(hostname);
        if (!(await extension.storage.local.get(key))[key]) throw new Error('Disabled');
        return analyzePrompt(EASYAI_API_URL, message.prompt, controller.signal);
    };
    run()
        .then(
            (result) => respond({ result }),
            () => respond({ error: true }),
        )
        .finally(() => {
            clearTimeout(timeout);
            if (pending.get(id) === controller) pending.delete(id);
        });
    return true;
});

async function scheduleExpiry() {
    if (!(await extension.alarms.get('expire-history')))
        await extension.alarms.create('expire-history', { periodInMinutes: 60 });
}
extension.runtime.onInstalled.addListener(scheduleExpiry);
extension.runtime.onStartup.addListener(scheduleExpiry);
extension.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'expire-history')
        return Promise.all([history(() => {}), syncCommunity().catch(() => {})]);
});
