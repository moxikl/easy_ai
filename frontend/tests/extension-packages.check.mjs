import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { strFromU8, unzipSync } from 'fflate';

const archive = async name => unzipSync(await readFile(new URL('../dist/downloads/' + name, import.meta.url)));
const legalFiles = ['privacy.html', 'impressum.html', 'disclaimer.html', 'third-party-notices.txt'];

for (const browser of ['chrome', 'firefox']) {
    test(browser + ' download contains the packaged extension', async () => {
        const files = await archive('easyai-' + browser + '.zip');
        const manifest = JSON.parse(strFromU8(files['manifest.json']));
        assert.equal(manifest.manifest_version, 3);
        assert.equal(
            browser === 'chrome' ? manifest.background.service_worker : manifest.background.scripts[0],
            'background.js',
        );

        const entryPoints = [
            'background.js',
            manifest.action.default_popup,
            manifest.options_ui.page,
            ...Object.values(manifest.icons),
            ...manifest.content_scripts.flatMap(entry => entry.js),
        ];
        for (const name of [...entryPoints, ...legalFiles, 'setup.html', 'pixel/bitcount.woff2', 'pixel/work-sans.woff2']) {
            assert.ok(files[name], name + ' is missing');
        }
        for (const name of ['setup.html', 'popup.html', 'dashboard.html']) {
            const html = strFromU8(files[name]);
            assert.match(html, /Neither the European Union nor EACEA can be held responsible/);
            for (const [, asset] of html.matchAll(/(?:src|href)="([^":#]+)"/g)) {
                assert.ok(files[asset], name + ' references missing ' + asset);
            }
        }
        assert.match(strFromU8(files['pixel/headings.css']), /local\('Pix32PixelFont'\)/);
        assert.ok(!Object.keys(files).some(name => /pix32/i.test(name)));
    });
}

test('coding-agent download contains its helper and legal notices', async () => {
    const files = await archive('easyai-impact.zip');
    for (const name of ['SKILL.md', 'scripts/impact.py', ...legalFiles.map(file => 'legal/' + file)]) {
        assert.ok(files['easyai-impact/' + name], name + ' is missing');
    }
});
