// Look for a slot beside the chat's own controls. Never mount inside the editable text.
const actionSelector = [
    '[data-testid="send-button"]', '[data-testid="send-message-button"]', '[data-testid="voice-mode-button"]',
    '[data-testid="composer-speech-button"]', '[data-testid="stop-button"]', 'button.send-button', '#composer-submit-button',
    '.send-button-container button', '[data-test-id="send-button"]', 'button[aria-label^="Submit" i]',
    'button[type="submit"]', 'button[aria-label^="Send" i]', 'button[aria-label^="Отправ" i]',
    'button[aria-label*="voice" i]', 'button[aria-label*="dictat" i]', 'button[aria-label*="microphone" i]',
    'button[aria-label*="голос" i]', '[role="toolbar"] button',
].join(',');
const trailingActions = '.trailing-actions-wrapper, [class~="[grid-area:trailing]"], [data-testid="composer-trailing-actions"]';

function horizontalRow(node) {
    const css = getComputedStyle(node);
    return css.display.includes('flex') && css.flexDirection.startsWith('row');
}

function toolbarSlot(box, editor, host) {
    for (const group of box.querySelectorAll(trailingActions)) {
        const row = horizontalRow(group) ? group : group.firstElementChild;
        if (!row || row.contains(editor) || !horizontalRow(row) || !row.querySelector('button')) continue;
        const before = Array.from(row.children).find(child => child !== host && child.getBoundingClientRect().width > 0);
        if (before) return { frame: box, row, before };
    }
    for (const action of box.querySelectorAll(actionSelector)) {
        if (editor.contains(action) || !action.getBoundingClientRect().width) continue;
        for (let item = action; item !== box; item = item.parentElement) {
            const row = item.parentElement;
            if (item.contains(editor) || row.closest('button, label, [role="button"], [contenteditable="true"]')) break;
            if (!horizontalRow(row)) continue;
            // A mic wrapper can include absolute ripples or tooltips alongside the button.
            const hasNeighbor = Array.from(row.children).some(child => child !== host && child !== item
                && child.getBoundingClientRect().width > 0
                && !['absolute', 'fixed'].includes(getComputedStyle(child).position)
                && (child.contains(editor) || child.matches('button,[role="button"]') || child.querySelector('button,[role="button"]')));
            const room = row.clientWidth - item.getBoundingClientRect().width;
            if (hasNeighbor || room >= 100 || row.getAttribute('role') === 'toolbar') return { frame: box, row, before: item };
        }
    }
}

export function composerLayout(editor, host, allowToolbar) {
    const form = editor.closest('form');
    const text = editor.getBoundingClientRect();
    let frame = editor;
    for (let box = editor.parentElement; box && !box.matches('body, main, [role="main"], html'); box = box.parentElement) {
        const bounds = box.getBoundingClientRect();
        // Keep searches local, even on pages that don't put their composer inside a form.
        if (bounds.height > text.height + 200 || (box !== form && bounds.width > text.width + 450)) break;
        if (bounds.width && bounds.height && (box === form || getComputedStyle(box).borderTopStyle !== 'none')) frame = box;
        if (allowToolbar) {
            const slot = toolbarSlot(box, editor, host);
            if (slot) return slot;
        }
        if (box === form) break;
    }
    return { frame };
}

const sample = document.createElement('canvas');
sample.width = sample.height = 1;
const paint = sample.getContext('2d', { willReadFrequently: true });
const themes = new Map();

export function composerTheme(frame) {
    for (let node = frame; node; node = node.parentElement) {
        const color = getComputedStyle(node).backgroundColor;
        if (color === 'rgba(0, 0, 0, 0)' || color === 'transparent' || !paint) continue;
        // Let the browser resolve rgb(), oklch() and color-mix() to the same sRGB pixel.
        if (!themes.has(color)) {
            paint.clearRect(0, 0, 1, 1);
            paint.fillStyle = color;
            paint.fillRect(0, 0, 1, 1);
            const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
            const theme = .2126 * r + .7152 * g + .0722 * b < 140 ? 'dark' : 'light';
            if (themes.size >= 64) themes.clear();
            themes.set(color, a >= 153 ? theme : null);
        }
        if (themes.get(color)) return themes.get(color);
    }
    const scheme = getComputedStyle(frame).colorScheme;
    if (scheme === 'light' || scheme === 'dark') return scheme;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
