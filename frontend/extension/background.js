import { countTokens } from 'gpt-tokenizer/encoding/o200k_base';
import { history, setPreference, shareWebsiteReport, saveSubmission, saveCountedReply, syncCommunity } from './history.js';
import { requestJevReview } from '../src/shared/jev-client.js';
import { scorePrompt } from '../src/shared/analysis-client.js';
import { readKey } from './jev-key.js';
import { sites, siteKey } from './sites.js';

const extension = globalThis.browser ?? globalThis.chrome;

// Discard queued receipts when Firefox's optional data permission is withdrawn.
extension.permissions.onRemoved.addListener((removed) => {
    if (removed.data_collection?.includes('technicalAndInteraction')) {
        return setPreference('share', false);
    }
});

extension.runtime.onMessage.addListener((message, sender, respond) => {
    if (!sender.tab || sender.tab.incognito || sender.frameId !== 0 || !sender.url) return false;
    if (message.type === 'website-report' && new URL(sender.url).origin === EASYAI_SITE_ORIGIN) {
        shareWebsiteReport(message.receipt).then(
            (status) => respond({ status }),
            () => respond({ status: 'failed' }),
        );
        return true;
    }
    const { hostname, protocol, origin } = new URL(sender.url);
    const website = origin === EASYAI_SITE_ORIGIN;
    const chat = protocol === 'https:' && Object.hasOwn(sites, hostname);
    if (!website && !chat) return false;
    if (['jev-status', 'jev-setup', 'jev-review', 'score-submission'].includes(message.type)) {
        const run = async () => {
            if (!website && !(await extension.storage.local.get(siteKey(hostname)))[siteKey(hostname)])
                throw new Error('Enable EasyAI for this site first.');
            if (message.type === 'jev-setup') {
                await extension.tabs.create({ url: extension.runtime.getURL('setup.html') + (message.replaceKey === true ? '#replace' : '#return') });
                return true;
            }
            const key = await readKey();
            if (message.type === 'jev-status') return Boolean(key);
            if (message.type === 'score-submission') {
                return scorePrompt(EASYAI_REVIEW_URL, message.prompt, AbortSignal.timeout(28000), key, website);
            }
            if (!['prompt', 'session'].includes(message.mode) || typeof message.text !== 'string' ||
                !message.text.trim() || Array.from(message.text).length > 24000)
                throw new Error('Select up to 24,000 characters for this review.');
            return requestJevReview(EASYAI_REVIEW_URL, message.mode, message.text, key);
        };
        run().then(result => respond({ result }), error => respond({ error: error.message, status: error.status }));
        return true;
    }
    if (!chat) return false;
    if (message.type === 'submitted') {
        saveSubmission(message, hostname).then(
            (receipt) => respond({ receipt }),
            () => respond({ error: true }),
        );
        return true;
    }
    if (message.type === 'count-reply') {
        const finish = async () => {
            if (!(await extension.storage.local.get(siteKey(hostname)))[siteKey(hostname)]) return;
            const options = { disallowedSpecial: new Set() };
            const counts = {
                tokens_in: message.receipt.forecast?.tokens_in ?? countTokens(message.prompt, options),
                tokens_out: countTokens(message.text, options),
            };
            if (message.receipt.collect || message.receipt.share) {
                await saveCountedReply(message.id, message.receipt, counts, hostname);
            }
            return counts;
        };
        finish().then((counts) => respond({ counts }), () => respond({ error: true }));
        return true;
    }
    return false;
});

async function scheduleExpiry() {
    if (!(await extension.alarms.get('expire-history')))
        await extension.alarms.create('expire-history', { periodInMinutes: 60 });
}
extension.runtime.onInstalled.addListener(async () => {
    await scheduleExpiry();
    await syncCommunity().catch(() => {});
});
extension.runtime.onStartup.addListener(scheduleExpiry);
extension.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'expire-history')
        return Promise.all([history(() => {}), syncCommunity().catch(() => {})]);
});
