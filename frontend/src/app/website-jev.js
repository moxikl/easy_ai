const storageName = 'easyai.personalJevKey';

export const hasExtensionKeySupport = () => document.documentElement.dataset.easyaiJev === '1';
export const websiteKey = () => sessionStorage.getItem(storageName) || localStorage.getItem(storageName);
export async function resolveKeySource() {
    if (hasExtensionKeySupport()) {
        try {
            if (await extensionJev('jev-status')) return 'extension';
        } catch (error) {
            if (!websiteKey()) throw error;
        }
    }
    return websiteKey() ? 'website' : null;
}
export function saveWebsiteKey(key, remember) {
    (remember ? localStorage : sessionStorage).setItem(storageName, key);
    (remember ? sessionStorage : localStorage).removeItem(storageName);
}
export function forgetWebsiteKey() {
    sessionStorage.removeItem(storageName);
    localStorage.removeItem(storageName);
}

// Only the result crosses the page boundary. The extension adds its key in the background worker.
export function extensionJev(type, fields = {}) {
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
        const stop = () => {
            clearTimeout(timer);
            document.removeEventListener('easyai:jev-result', receive);
        };
        function receive(event) {
            let reply;
            try { reply = JSON.parse(event.detail); } catch { return; }
            if (reply?.id !== id) return;
            stop();
            if (reply.error) reject(Object.assign(new Error(reply.error), { status: reply.status }));
            else resolve(reply.result);
        }
        const timer = setTimeout(() => {
            stop();
            reject(new Error('The extension did not respond. Reload this page and try again.'));
        }, type === 'jev-status' ? 3500 : 32000);
        document.addEventListener('easyai:jev-result', receive);
        document.dispatchEvent(new CustomEvent('easyai:jev', { detail: JSON.stringify({ id, type, ...fields }) }));
    });
}
