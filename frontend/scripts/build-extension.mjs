import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'esbuild';
import { strToU8, zipSync } from 'fflate';
import { devApi, devHost, devPort, frontendRoot, loadEnvironment } from '../config/environment.mjs';
import { hostPatterns, sites } from '../extension/sites.js';
import { euFundingDisclaimer } from '../src/shared/euFunding.js';

const extensionDir = path.join(frontendRoot, 'extension');
const publicDir = path.join(frontendRoot, 'public');
const distDir = path.join(frontendRoot, 'extension-dist');
const { version } = JSON.parse(await readFile(path.join(frontendRoot, 'package.json'), 'utf8'));
const footer = `<footer class="eu-funding">
    <img src="eu-cofunded-en.png" width="224" alt="Co-funded by the European Union">
    <p>${euFundingDisclaimer}</p>
</footer>`;

const notices = [
    'privacy.html', 'impressum.html', 'disclaimer.html', 'legal.css', 'third-party-notices.txt',
    'eu-funding.css', 'eu-cofunded-en.png', 'eu-cofunded-de.png',
    'pixel/theme.css', 'pixel/headings.css', 'pixel/globe.png',
    'pixel/bitcount.woff2', 'pixel/OFL.txt', 'pixel/work-sans.woff2', 'pixel/work-sans-OFL.txt',
];

const browserSettings = {
    chrome: { background: { service_worker: 'background.js' } },
    firefox: {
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
    },
};

function serviceUrl(value, base, label) {
    const url = new URL(value, base);
    const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !localHttp) throw new Error('Use HTTPS for the ' + label + ' service.');
    return url;
}

function buildConfiguration(development) {
    const mode = development ? 'development' : 'production';
    const env = loadEnvironment(mode);
    const hostname = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'easyai-prompt-analyzer.vercel.app';
    const defaultOrigin = development ? 'http://' + devHost + ':' + devPort : 'https://' + hostname;
    const site = new URL(env.VITE_SITE_ORIGIN || defaultOrigin);
    const api = serviceUrl(env.VITE_API_BASE_URL || (development ? devApi : '/api'), site, 'analysis');
    const review = serviceUrl((development && env.JEV_DEV_API) || api.href, site, 'Jev review');
    const community = serviceUrl((development && env.COMMUNITY_DEV_API) || api.href, site, 'community');
    return { mode, site, api, review, community };
}

function extensionManifest({ site, api, review, community }) {
    const chatHosts = hostPatterns(Object.keys(sites).map(host => 'https://' + host));
    return {
        manifest_version: 3,
        name: 'EasyAI Prompt Analyzer',
        version,
        incognito: 'not_allowed',
        description: 'Check prompt quality and estimated resource use after sending on ChatGPT, Claude, and Gemini.',
        icons: { 48: 'icon48.png', 128: 'icon128.png' },
        action: { default_popup: 'popup.html', default_title: 'EasyAI · Home' },
        options_ui: { page: 'dashboard.html', open_in_tab: true },
        permissions: ['storage', 'alarms'],
        host_permissions: [...new Set([...chatHosts, ...hostPatterns([site, api, community, review])])],
        content_scripts: [
            { matches: chatHosts, js: ['content.js'], run_at: 'document_idle' },
            { matches: hostPatterns([site]), js: ['website.js'], run_at: 'document_idle' },
        ],
    };
}

async function bundleScripts({ mode, site, api, review, community }) {
    const urlValue = url => JSON.stringify(url.href.replace(/\/+$/, ''));
    const { outputFiles } = await build({
        absWorkingDir: extensionDir,
        entryPoints: ['background.js', 'content.js', 'popup.js', 'dashboard.js', 'website.js', 'setup.jsx'],
        bundle: true,
        format: 'iife',
        jsx: 'automatic',
        target: ['chrome109', 'firefox140'],
        outdir: 'out',
        write: false,
        loader: { '.css': 'text', '.png': 'dataurl' },
        define: {
            'process.env.NODE_ENV': JSON.stringify(mode),
            EASYAI_SITE_ORIGIN: JSON.stringify(site.origin),
            EASYAI_API_URL: urlValue(api),
            EASYAI_REVIEW_URL: urlValue(review),
            EASYAI_COMMUNITY_URL: urlValue(community),
        },
    });
    return Object.fromEntries(outputFiles.map(file => [path.basename(file.path), file.contents]));
}

async function readFiles(directory, names) {
    return Object.fromEntries(await Promise.all(names.map(async name => [
        name, await readFile(path.join(directory, name)),
    ])));
}

async function extensionAssets() {
    const pages = await readFiles(extensionDir, ['setup.html', 'popup.html', 'dashboard.html']);
    for (const [name, bytes] of Object.entries(pages)) {
        const html = bytes.toString('utf8');
        const placeholder = '<!-- EU funding notice -->';
        if (!html.includes(placeholder)) throw new Error('Missing funding notice in ' + name);
        pages[name] = strToU8(html.replace(placeholder, footer));
    }

    const fontDir = path.join(frontendRoot, 'node_modules/@fontsource-variable/bricolage-grotesque');
    return {
        ...pages,
        ...await readFiles(extensionDir, ['appearance.css', 'setup.css', 'popup.css', 'dashboard.css', 'icon48.png', 'icon128.png']),
        ...await readFiles(publicDir, ['pixel/night-valley.png']),
        'jev-form.css': await readFile(path.join(frontendRoot, 'src/shared/JevSetup.css')),
        'bricolage.woff2': await readFile(path.join(fontDir, 'files/bricolage-grotesque-latin-wght-normal.woff2')),
        'font-license.txt': await readFile(path.join(fontDir, 'LICENSE')),
    };
}

async function writeZip(directory, name, files) {
    const destination = path.join(directory, name);
    const temporary = destination + '.' + process.pid + '.tmp';
    const archive = zipSync(files, { mtime: new Date(2000, 0, 1) });
    try {
        await writeFile(temporary, archive);
        await rename(temporary, destination);
    } finally {
        await rm(temporary, { force: true });
    }
}

async function writeUnpacked(directory, files) {
    // Drop files from older manifests and asset lists on rebuild.
    await rm(directory, { recursive: true, force: true });
    const folders = new Set(Object.keys(files).map(name => path.dirname(name)));
    await Promise.all([...folders].map(folder => mkdir(path.join(directory, folder), { recursive: true })));
    await Promise.all(Object.entries(files).map(([name, bytes]) => writeFile(path.join(directory, name), bytes)));
}

const development = process.argv.includes('--development');
const output = development ? distDir : path.join(distDir, 'production');
const downloads = development ? path.join(distDir, 'downloads') : path.join(publicDir, 'downloads');
const configuration = buildConfiguration(development);
const manifest = extensionManifest(configuration);
const [scripts, assets, legal, skill] = await Promise.all([
    bundleScripts(configuration),
    extensionAssets(),
    readFiles(publicDir, notices),
    readFiles(path.join(frontendRoot, 'skills/easyai-impact'), ['SKILL.md', 'scripts/impact.py']),
]);
await mkdir(downloads, { recursive: true });

const skillFiles = {
    ...skill,
    ...Object.fromEntries(Object.entries(legal).map(([name, bytes]) => ['legal/' + name, bytes])),
};
await writeZip(downloads, 'easyai-impact.zip', Object.fromEntries(
    Object.entries(skillFiles).map(([name, bytes]) => ['easyai-impact/' + name, bytes]),
));

for (const [browser, settings] of Object.entries(browserSettings)) {
    const files = {
        ...scripts,
        ...assets,
        ...legal,
        'manifest.json': strToU8(JSON.stringify({ ...manifest, ...settings }, null, 2)),
    };
    await writeUnpacked(path.join(output, browser), files);
    await writeZip(downloads, 'easyai-' + browser + '.zip', files);
    console.log('Built EasyAI for ' + browser);
}
