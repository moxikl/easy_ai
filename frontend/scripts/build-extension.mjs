import { build } from 'esbuild';
import { zipSync, strToU8 } from 'fflate';
import { loadEnv } from 'vite';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { sites } from '../extension/sites.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(project, 'extension');
const output = path.join(project, 'extension-dist');
const downloads = path.join(project, 'public/downloads');
const apiUrl = new URL(process.env.VITE_API_BASE_URL || loadEnv('production', project).VITE_API_BASE_URL);
if (apiUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(apiUrl.hostname)) {
    throw new Error('Use HTTPS for the analysis service.');
}
const matches = Object.keys(sites).map((host) => 'https://' + host + '/*');
const manifest = {
    manifest_version: 3,
    name: 'EasyAI Prompt Analyzer',
    version: '1.2.0',
    description:
        'Check prompt quality and estimated resource use as you write on ChatGPT, Claude, and Gemini.',
    icons: { 48: 'icon48.png', 128: 'icon128.png' },
    action: { default_popup: 'popup.html', default_title: 'EasyAI site settings' },
    permissions: ['storage', 'alarms'],
    host_permissions: [...matches, apiUrl.origin + '/*'],
    content_scripts: [{ matches, js: ['content.js'], run_at: 'document_idle' }],
};

const bundle = await build({
    absWorkingDir: source,
    entryPoints: ['background.js', 'content.js', 'popup.js', 'dashboard.js'],
    bundle: true,
    format: 'iife',
    target: ['chrome109', 'firefox140'],
    outdir: 'out',
    write: false,
    loader: { '.css': 'text' },
    define: { EASYAI_API_URL: JSON.stringify(apiUrl.href.replace(/\/+$/, '')) },
});
const assets = Object.fromEntries(
    bundle.outputFiles.map((file) => [path.basename(file.path), file.contents]),
);
for (const name of ['popup.html', 'popup.css', 'dashboard.html', 'dashboard.css', 'icon48.png', 'icon128.png']) {
    assets[name] = await readFile(path.join(source, name));
}
await mkdir(downloads, { recursive: true });
for (const browser of ['chrome', 'firefox']) {
    const settings =
        browser === 'chrome'
            ? { background: { service_worker: 'background.js' } }
            : {
                  background: { scripts: ['background.js'] },
                  browser_specific_settings: {
                      gecko: {
                          id: 'prompt-analyzer@easyai.local',
                          strict_min_version: '140.0',
                          data_collection_permissions: { required: ['websiteContent'] },
                      },
                      gecko_android: { strict_min_version: '142.0' },
                  },
              };
    const files = {
        ...assets,
        'manifest.json': strToU8(JSON.stringify({ ...manifest, ...settings }, null, 2)),
    };
    const dir = path.join(output, browser);
    await mkdir(dir, { recursive: true });
    for (const [name, bytes] of Object.entries(files)) await writeFile(path.join(dir, name), bytes);
    const zip = path.join(downloads, 'easyai-' + browser + '.zip');
    const temporary = zip + '.' + process.pid + '.tmp';
    await writeFile(temporary, zipSync(files));
    await rename(temporary, zip);
    console.log('Built EasyAI for ' + browser);
}
