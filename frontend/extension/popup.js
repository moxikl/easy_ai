import { sites, siteKey } from './sites';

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
            try {
                const origins = ['https://' + host + '/*', new URL(EASYAI_API_URL).origin + '/*'];
                if (input.checked && !(await extension.permissions.request({ origins }))) {
                    throw new Error('Permission declined');
                }
                await extension.storage.local.set({ [key]: input.checked });
                document.querySelector('#notice').textContent = input.checked
                    ? 'Enabled. Refresh an already open chat if the score button is missing.'
                    : 'Inline analysis is off for ' + site.name + '.';
            } catch {
                input.checked = !input.checked;
                document.querySelector('#notice').textContent =
                    'Could not change this site. Check extension permissions and try again.';
            } finally {
                input.disabled = false;
            }
        });
        label.append(input);
        document.querySelector('#sites').append(label);
    }
}
initialize();
