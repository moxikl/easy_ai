import { build } from 'esbuild';
import { zipSync, strToU8 } from 'fflate';
import { loadEnv } from 'vite';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { sites } from '../extension/sites.js';
import { euFundingDisclaimer } from '../src/euFunding.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(project, 'extension');
const development = process.argv.includes('--development');
const extensionDist = path.join(project, 'extension-dist');
const output = development ? extensionDist : path.join(extensionDist, 'production');
const downloads = development ? path.join(extensionDist, 'downloads') : path.join(project, 'public/downloads');
const env = loadEnv(development ? 'development' : 'production', project, ['VITE_', 'COMMUNITY_', 'JEV_']);
const siteUrl = new URL(
    env.VITE_SITE_ORIGIN ||
        (development ? 'http://127.0.0.1:4826' : 'https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || 'easyai-prompt-analyzer.vercel.app')),
);
const apiUrl = new URL(env.VITE_API_BASE_URL || (development ? 'http://127.0.0.1:8000' : '/api'), siteUrl);
const reviewUrl = new URL((development && env.JEV_DEV_API) || apiUrl);
if (reviewUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(reviewUrl.hostname)) {
    throw new Error('Use HTTPS for the Jev review service.');
}
const communityUrl = new URL(
    (development && (process.env.COMMUNITY_DEV_API || env.COMMUNITY_DEV_API)) || apiUrl,
);
if (communityUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(communityUrl.hostname)) {
    throw new Error('Use HTTPS for the community service.');
}
if (apiUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(apiUrl.hostname)) {
    throw new Error('Use HTTPS for the analysis service.');
}
const hostPattern = (url) => url.protocol + '//' + url.hostname + '/*';
const websiteMatch = hostPattern(siteUrl);
const matches = Object.keys(sites).map((host) => 'https://' + host + '/*');
const manifest = {
    manifest_version: 3,
    name: 'EasyAI Prompt Analyzer',
    version: '1.7.1',
    incognito: 'not_allowed',
    description:
        'Check prompt quality and estimated resource use after sending on ChatGPT, Claude, and Gemini.',
    icons: { 48: 'icon48.png', 128: 'icon128.png' },
    action: { default_popup: 'popup.html', default_title: 'EasyAI · Home' },
    options_ui: { page: 'dashboard.html', open_in_tab: true },
    permissions: ['storage', 'alarms'],
    host_permissions: [
        ...new Set([...matches, websiteMatch, hostPattern(apiUrl), hostPattern(communityUrl), hostPattern(reviewUrl)]),
    ],
    content_scripts: [
        { matches, js: ['content.js'], run_at: 'document_idle' },
        { matches: [websiteMatch], js: ['website.js'], run_at: 'document_idle' },
    ],
};

const bundle = await build({
    absWorkingDir: source,
    entryPoints: ['background.js', 'content.js', 'popup.js', 'dashboard.js', 'website.js', 'setup.jsx'],
    bundle: true,
    format: 'iife',
    jsx: 'automatic',
    target: ['chrome109', 'firefox140'],
    outdir: 'out',
    write: false,
    loader: { '.css': 'text' },
    define: {
        'process.env.NODE_ENV': JSON.stringify(development ? 'development' : 'production'),
        EASYAI_SITE_ORIGIN: JSON.stringify(siteUrl.origin),
        EASYAI_REVIEW_URL: JSON.stringify(reviewUrl.href.replace(/\/+$/, '')),
        EASYAI_API_URL: JSON.stringify(apiUrl.href.replace(/\/+$/, '')),
        EASYAI_COMMUNITY_URL: JSON.stringify(communityUrl.href.replace(/\/+$/, '')),
    },
});
const assets = Object.fromEntries(
    bundle.outputFiles.map((file) => [path.basename(file.path), file.contents]),
);
for (const name of [
    'setup.html',
    'setup.css',
    'popup.html',
    'popup.css',
    'dashboard.html',
    'dashboard.css',
    'icon48.png',
    'icon128.png',
]) {
    const file = await readFile(path.join(source, name));
    if (name.endsWith('.html')) {
        const footer = `<footer class="eu-funding">
            <img src="eu-cofunded-en.png" width="224" alt="Co-funded by the European Union">
            <p>${euFundingDisclaimer}</p>
        </footer>`;
        assets[name] = strToU8(file.toString('utf8').replace('<!-- EU funding notice -->', footer));
    } else {
        assets[name] = file;
    }
}
const legalFiles = [
    'privacy.html', 'impressum.html', 'disclaimer.html', 'legal.css', 'third-party-notices.txt',
    'eu-funding.css', 'eu-cofunded-en.png', 'eu-cofunded-de.png',
];
for (const name of legalFiles) {
    assets[name] = await readFile(path.join(project, 'public', name));
}
assets['jev-form.css'] = await readFile(path.join(project, 'src/JevSetup.css'));
const fontDir = path.join(project, 'node_modules/@fontsource-variable/bricolage-grotesque');
assets['bricolage.woff2'] = await readFile(
    path.join(fontDir, 'files/bricolage-grotesque-latin-wght-normal.woff2'),
);
assets['font-license.txt'] = await readFile(path.join(fontDir, 'LICENSE'));
await mkdir(downloads, { recursive: true });
const skillFiles = {};
for (const file of ['SKILL.md', 'scripts/impact.py']) {
    skillFiles['easyai-impact/' + file] = await readFile(path.join(project, 'skills/easyai-impact', file));
}
for (const name of legalFiles) {
    skillFiles['easyai-impact/legal/' + name] = assets[name];
}
const skillZip = path.join(downloads, 'easyai-impact.zip');
const skillTemp = skillZip + '.' + process.pid + '.tmp';
await writeFile(skillTemp, zipSync(skillFiles));
await rename(skillTemp, skillZip);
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
                          data_collection_permissions: {
                              required: ['websiteContent', 'personalCommunications', 'authenticationInfo'],
                              optional: ['technicalAndInteraction'],
                          },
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
    await writeFile(temporary, zipSync(files, { mtime: new Date(2000, 0, 1) }));
    await rename(temporary, zip);
    console.log('Built EasyAI for ' + browser);
}
