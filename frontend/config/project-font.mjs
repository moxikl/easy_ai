import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const fontPath = 'pixel/Pix32.ttf';
const stylesheet = 'pixel/headings.css';
const projectHeadings = `
@font-face {
    font-family: 'Pix32';
    src: url('Pix32.ttf') format('truetype');
    font-weight: 400;
    font-display: swap;
}

/* Use a double-storey g and lowercase p and q with descenders. */
@font-face {
    font-family: 'Pix32';
    src: url('work-sans.woff2') format('woff2');
    font-weight: 400;
    font-variation-settings: 'wght' 520;
    font-display: swap;
    size-adjust: 86%;
    unicode-range: U+0067, U+0071;
}

@font-face {
    font-family: 'Pix32';
    src: url('bitcount.woff2') format('woff2');
    font-weight: 400;
    font-display: swap;
    size-adjust: 85%;
    unicode-range: U+0070;
}

:root {
    --heading-font: 'Pix32', 'Bitcount Prop Single', var(--display, system-ui, sans-serif);
}
`;

export function projectFont() {
    let config;
    const hasFont = () => existsSync(path.join(config.publicDir, fontPath));
    const readHeadings = async () => (await readFile(path.join(config.publicDir, stylesheet), 'utf8')) + projectHeadings;

    return {
        name: 'easyai-project-font',
        configResolved(resolved) {
            config = resolved;
        },
        configureServer(server) {
            server.middlewares.use('/' + stylesheet, async (request, response, next) => {
                if (!['GET', 'HEAD'].includes(request.method) || !hasFont()) return next();
                try {
                    const css = await readHeadings();
                    response.setHeader('Content-Type', 'text/css; charset=utf-8');
                    response.setHeader('Cache-Control', 'no-cache');
                    response.end(request.method === 'HEAD' ? undefined : css);
                } catch (error) {
                    next(error);
                }
            });
        },
        async writeBundle({ dir }) {
            if (hasFont()) await writeFile(path.join(dir, stylesheet), await readHeadings());
        },
    };
}
