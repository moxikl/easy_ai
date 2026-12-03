// Firefox needs string details for events that cross script worlds.
const api = globalThis.browser ?? globalThis.chrome;
if (location.origin === EASYAI_SITE_ORIGIN) {
    document.addEventListener('easyai:report', async (event) => {
        let id;
        let status = 'failed';
        try {
            const receipt = JSON.parse(event.detail);
            id = receipt.id;
            const reply = await api.runtime.sendMessage({ type: 'website-report', receipt });
            status = reply?.status || status;
        } finally {
            document.dispatchEvent(
                new CustomEvent('easyai:receipt', {
                    detail: JSON.stringify({ id, status }),
                }),
            );
        }
    });
    document.addEventListener('easyai:jev', async (event) => {
        let request;
        try { request = JSON.parse(event.detail); } catch { return; }
        if (!request || !['jev-status', 'jev-setup', 'score-submission', 'jev-review'].includes(request.type)) return;
        let reply;
        try {
            reply = await api.runtime.sendMessage(request);
        } catch {
            reply = { error: 'Reload EasyAI to reconnect the extension.' };
        }
        document.dispatchEvent(new CustomEvent('easyai:jev-result', {
            detail: JSON.stringify({ ...reply, id: request.id }),
        }));
    });
    document.documentElement.dataset.easyaiJev = '1';
    document.documentElement.dataset.easyaiInstalled = 'true';
    document.dispatchEvent(new Event('easyai:ready'));
}
