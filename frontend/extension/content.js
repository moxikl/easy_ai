import { composerLayout, composerTheme } from './composer-layout.js';
import { createJevPanel } from './jev-panel.js';
import { sites, siteKey } from './sites.js';
import { chipLabel, createWaterMeter, element, renderSentReport } from './inline-report.js';
import workSans from '../public/pixel/work-sans.woff2';
import bitcount from '../public/pixel/bitcount.woff2';
import styles from './inline.css';
import globe from '../public/pixel/globe.png';
import { observeReply } from './observe-reply.js';
import { estimateAnalysis, resources } from '../src/shared/resourceProfile.js';

const extension = globalThis.browser ?? globalThis.chrome;

const site = sites[location.hostname];
const { selector } = site;
const key = siteKey(location.hostname);
const host = document.createElement('div');
host.setAttribute('data-easyai-inline', '');
const root = host.attachShadow({ mode: 'open' });
const style = document.createElement('style');
style.textContent = styles;
root.append(style);

const widget = element('div', 'widget');
widget.style.setProperty('--brand-globe', 'url(' + globe + ')');
const chip = element('button', 'chip');
const label = element('span', 'chip-label', 'EasyAI');
const waterMeter = createWaterMeter();
chip.append(label, waterMeter.meter);
const flyout = element('div', 'flyout');
const topLayer = typeof flyout.showPopover === 'function';
if (topLayer) flyout.setAttribute('popover', 'manual');
const panel = element('section', 'panel');
chip.type = 'button';
panel.id = 'easyai-feedback';
panel.setAttribute('aria-label', 'EasyAI prompt feedback');
chip.setAttribute('aria-controls', panel.id);
flyout.append(panel);
widget.append(chip, flyout);
root.append(widget);

let editor = null;
let enabled = false;
let expanded = false;
let composing = false;
let frame = 0;
let lastTurn;
const watchers = new Set();
const jev = createJevPanel(site, readDraft, element);
const feedback = element('div', 'sent-report');
panel.append(jev.section, waterMeter.summary, feedback);
let chatPath = location.pathname;
let session = { input: 0, output: 0 };

function showTurn(turn, counts, counted) {
    if (!enabled || turn.session !== session || !counts || (turn.counted && !counted)) return;
    const analysis = estimateAnalysis(counts);
    // The completed reply replaces this turn's forecast, even after a newer send.
    session.input += analysis.tokens_in - (turn.analysis?.tokens_in ?? 0);
    session.output += analysis.tokens_out - (turn.analysis?.tokens_out ?? 0);
    turn.analysis = analysis;
    turn.counted = counted;
    if (turn === lastTurn) render();
    else renderWater();
}

function renderWater() {
    const value = waterMeter.update(resources(session.input, session.output).water);
    const review = label.textContent === 'EasyAI' ? 'EasyAI prompt review' : 'EasyAI prompt review · ' + label.textContent;
    chip.title = review + ' · Estimated cooling water this session: ' + value;
    chip.setAttribute('aria-label', chip.title);
}

function render() {
    const turn = lastTurn?.path === location.pathname ? lastTurn : null;
    label.textContent = chipLabel(turn);
    chip.setAttribute('aria-expanded', String(expanded));
    renderWater();
    syncFlyout();
    jev.update();
    renderSentReport(feedback, expanded ? turn : null);
}

function readDraft() {
    return (editor?.value ?? editor?.innerText ?? '').trim();
}

function syncFlyout() {
    flyout.hidden = !expanded;
    if (!topLayer || !host.isConnected) return;
    if (expanded && !flyout.matches(':popover-open')) flyout.showPopover();
    if (!expanded && flyout.matches(':popover-open')) flyout.hidePopover();
}

function position() {
    const { frame, row, before } = composerLayout(editor, host, topLayer);
    const docked = Boolean(row);
    widget.dataset.theme = composerTheme(frame);
    host.toggleAttribute('data-toolbar', docked);
    if (docked) {
        if (host.parentElement !== row || host.nextElementSibling !== before) row.insertBefore(host, before);
    } else {
        if (host.parentElement !== document.body) document.body.append(host);
        const box = frame.getBoundingClientRect();
        const height = chip.offsetHeight;
        const above = box.top >= height + 4 || innerHeight - box.bottom < height;
        host.dataset.edge = above ? 'top' : 'bottom';
        host.style.right = Math.max(6, Math.min(innerWidth - chip.offsetWidth - 6, innerWidth - box.right + 14)) + 'px';
        host.style.top = Math.max(2, Math.min(innerHeight - height, above ? box.top - height + 1 : box.bottom - 1)) + 'px';
    }
    if (!expanded) return;
    syncFlyout();
    const rect = chip.getBoundingClientRect();
    const margin = 8;
    const gap = 7;
    const above = rect.top - margin - gap;
    const below = innerHeight - rect.bottom - margin - gap;
    // Where both sides fit, open away from the draft so it stays readable.
    const needed = Math.min(340, panel.scrollHeight + 2);
    const toolbarBelowText = docked ? rect.top >= editor.getBoundingClientRect().top : host.dataset.edge === 'bottom';
    const opensAbove = Math.min(above, below) >= needed ? !toolbarBelowText : above >= below;
    const width = flyout.offsetWidth;
    const left = Math.max(margin, Math.min(innerWidth - width - margin, rect.right - width + 10));
    flyout.dataset.side = opensAbove ? 'above' : 'below';
    flyout.style.left = left + 'px';
    flyout.style.top = opensAbove ? 'auto' : rect.bottom + gap + 'px';
    flyout.style.bottom = opensAbove ? innerHeight - rect.top + gap + 'px' : 'auto';
    flyout.style.setProperty('--pointer-x', Math.max(12, Math.min(width - 12, rect.left + rect.width / 2 - left)) + 'px');
    flyout.style.setProperty('--panel-height', Math.max(0, Math.min(340, opensAbove ? above : below)) + 'px');
}

const editorResizeObserver = new ResizeObserver(requestRefresh);

function refresh() {
    frame = 0;
    if (!enabled) return;
    if (chatPath !== location.pathname) {
        chatPath = location.pathname;
        jev.reset();
        render();
    }
    if (lastTurn && lastTurn.path !== location.pathname) {
        if (site.newChat.test(lastTurn.path) && !site.newChat.test(location.pathname)) lastTurn.path = location.pathname;
        else lastTurn = null;
        render();
    }
    const visible = (node) => {
        const rect = node.getBoundingClientRect();
        return (
            rect.width > 0 &&
            rect.height > 0 &&
            rect.bottom > 0 &&
            rect.top < innerHeight &&
            getComputedStyle(node).visibility === 'visible'
        );
    };
    const next = Array.from(document.querySelectorAll(selector)).find(visible) || null;
    if (next !== editor) {
        editorResizeObserver.disconnect();
        editor = next;
        if (editor) {
            editorResizeObserver.observe(editor);
            editorResizeObserver.observe(chip);
            editorResizeObserver.observe(panel);
        }
        expanded = false;
        composing = false;
        render();
    }
    if (!editor) {
        host.remove();
        return;
    }
    position();
    jev.update();
}

function requestRefresh() {
    if (enabled && !frame) frame = requestAnimationFrame(refresh);
}
const observer = new MutationObserver(requestRefresh);
const themeObserver = new MutationObserver(requestRefresh);
const systemTheme = matchMedia('(prefers-color-scheme: dark)');

function setEnabled(value) {
    if (enabled === value) return;
    enabled = value;
    if (value) {
        for (const node of [document.documentElement, document.body]) {
            themeObserver.observe(node, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-scheme'] });
        }
        systemTheme.addEventListener('change', requestRefresh);
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['contenteditable', 'hidden', 'aria-hidden', 'id', 'data-testid'],
        });
        refresh();
    } else {
        jev.reset();
        observer.disconnect();
        themeObserver.disconnect();
        systemTheme.removeEventListener('change', requestRefresh);
        expanded = false;
        syncFlyout();
        for (const stop of watchers) stop();
        session = { input: 0, output: 0 };
        lastTurn = null;
        candidate = null;
        editorResizeObserver.disconnect();
        host.remove();
        editor = null;
    }
}
async function refreshKeyStatus() {
    if (!expanded || !enabled) return;
    try {
        const reply = await extension.runtime.sendMessage({ type: 'jev-status' });
        if (typeof reply?.result === 'boolean') jev.setNeedsKey(!reply.result);
    } catch { /* The next review reports a disconnected extension. */ }
}
chip.onclick = () => {
    expanded = !expanded;
    refreshKeyStatus();
    render();
    if (editor) position();
};
// Chat composers often handle keys and clicks on the entire toolbar.
for (const type of ['click', 'input']) root.addEventListener(type, event => event.stopPropagation());
root.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Escape' && expanded) {
        expanded = false;
        render();
        chip.focus();
    }
});
// Confirm a send gesture against a new matching user turn before sending any text.
let candidate;
function trackReply(item, read, turn) {
    lastTurn = turn;
    render();
    const saved = extension.runtime.sendMessage(item).then((reply) => {
        showTurn(turn, reply?.receipt?.forecast, false);
        return reply?.receipt;
    }).catch(() => undefined);
    const started = Date.now();
    const timer = setInterval(async () => {
        const reply = read();
        if (reply?.ended || Date.now() - started > 60 * 60 * 1000) return stop();
        if (!reply?.text) return;
        stop();
        const receipt = await saved;
        if (!receipt || !enabled || turn.session !== session) return;
        try {
            const response = await extension.runtime.sendMessage({
                type: 'count-reply', id: item.id, receipt, prompt: item.prompt, text: reply.text,
            });
            showTurn(turn, response?.counts, true);
        } catch { /* The forecast survives if the extension is reloaded mid-turn. */ }
    }, 250);
    function stop() {
        clearInterval(timer);
        watchers.delete(stop);
    }
    watchers.add(stop);
}

async function scoreSubmission(turn, prompt) {
    turn.pending = true;
    render();
    try {
        const reply = await extension.runtime.sendMessage({ type: 'score-submission', prompt });
        if (!reply?.result) {
            turn.keyRequired = [401, 403].includes(reply?.status);
            if (turn.keyRequired) jev.setNeedsKey(true);
            throw new Error(reply?.error || 'Jev scoring is unavailable.');
        }
        turn.score = reply.result;
    } catch (error) {
        turn.error = error.message;
    } finally {
        turn.pending = false;
        if (enabled && turn === lastTurn) render();
    }
}

function noteSend(event) {
    if (!enabled || !editor || composing || !event.isTrusted) return;
    const button = event.target.closest?.('button');
    if (
        event.type === 'keydown' &&
        (event.key !== 'Enter' || event.shiftKey || event.isComposing || !editor.contains(event.target))
    )
        return;
    if (event.type === 'submit' && !event.target.contains(editor)) return;
    if (
        event.type === 'click' &&
        !button?.matches(
            '[data-testid="send-button"], [data-testid="send-message-button"], .send-button, [aria-label^="Send" i], [aria-label^="Отправ" i]',
        )
    )
        return;
    const prompt = readDraft();
    if (!prompt || candidate?.prompt === prompt) return;
    const item = {
        type: 'submitted',
        id: crypto.randomUUID(),
        prompt,
    };
    const reviewedScore = jev.scoreForDraft(prompt);
    const read = observeReply(site, prompt);
    candidate = item;
    const until = Date.now() + 15000;
    function confirm() {
        if (candidate !== item) return;
        const observed = read();
        if (observed?.submitted) {
            const turn = { path: location.pathname, score: reviewedScore, session };
            trackReply(item, read, turn);
            if (!reviewedScore) scoreSubmission(turn, prompt);
        } else if (!observed?.ended && Date.now() < until) {
            setTimeout(confirm, 60);
            return;
        }
        candidate = null;
    }
    setTimeout(confirm, 0);
}

function connectToPage() {
    // Re-injection in the same live extension context must keep the original
    // session and its send listeners, even while the site toggle is off.
    if (globalThis.easyaiInlineDocument === document) return;
    globalThis.easyaiInlineDocument = document;

    // Shadow trees resolve font faces through the owner document.
    for (const face of [
        new FontFace('EasyAI Work Sans', workSans, { weight: '100 900' }),
        new FontFace('EasyAI Bitcount', bitcount, { weight: '400 700' }),
        new FontFace('EasyAI Pix32', 'local("Pix32PixelFont"), local("Pix32")'),
        new FontFace('EasyAI Pix32', workSans, { unicodeRange: 'U+0067,U+0071', sizeAdjust: '86%', variationSettings: '"wght" 520' }),
        new FontFace('EasyAI Pix32', bitcount, { unicodeRange: 'U+0070', sizeAdjust: '85%' }),
    ]) document.fonts.add(face);

    // Firefox unloads the old content script on update but leaves its DOM behind.
    for (const previous of document.querySelectorAll('[data-easyai-inline]')) previous.remove();

    window.addEventListener('focus', refreshKeyStatus);
    document.addEventListener('pointerdown', (event) => {
        if (expanded && !event.composedPath().includes(host)) {
            expanded = false;
            render();
        }
    }, true);
    document.addEventListener('input', (event) => {
        if (editor?.contains(event.target)) jev.update();
    }, true);
    document.addEventListener('compositionstart', (event) => {
        if (editor?.contains(event.target)) composing = true;
    }, true);
    document.addEventListener('compositionend', (event) => {
        if (editor?.contains(event.target)) composing = false;
    }, true);
    window.addEventListener('resize', requestRefresh);
    document.addEventListener('scroll', requestRefresh, true);
    let changedDuringStartup = false;
    extension.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && key in changes) {
            changedDuringStartup = true;
            setEnabled(changes[key].newValue === true);
        }
    });
    render();
    extension.storage.local.get(key).then((settings) => {
        if (!changedDuringStartup) setEnabled(settings[key] === true);
    });
    for (const name of ['keydown', 'click', 'submit']) document.addEventListener(name, noteSend, true);
}

connectToPage();
