import { createJevPanel } from './jev-panel';
import { sites, siteKey } from './sites';
import { resourceMetrics } from '../src/analysis-client';
import styles from './inline.css';
import { observeReply } from './observe-reply';
import { estimateAnalysis } from '../src/resourceProfile';

const extension = globalThis.browser ?? globalThis.chrome;

const site = sites[location.hostname];
const { selector } = site;
const key = siteKey(location.hostname);
const host = document.createElement('div');
host.setAttribute('data-easyai-inline', '');
host.style.cssText =
    'position:fixed!important;z-index:2147483646!important;width:max-content!important;margin:0!important;padding:0!important;';
const root = host.attachShadow({ mode: 'open' });
const style = document.createElement('style');
style.textContent = styles;
root.append(style);

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

const widget = element('div', 'widget');
const chip = element('button', 'chip', 'EasyAI');
const panel = element('section', 'panel');
chip.type = 'button';
panel.id = 'easyai-feedback';
panel.setAttribute('aria-label', 'EasyAI prompt feedback');
chip.setAttribute('aria-controls', panel.id);
widget.append(panel, chip);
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
panel.append(jev.section, feedback);
let chatPath = location.pathname;

function showTurn(turn, counts, counted) {
    if (!enabled || turn !== lastTurn || turn.path !== location.pathname || !counts) return;
    turn.analysis = estimateAnalysis(counts);
    turn.counted = counted;
    render();
}

function render() {
    const turn = lastTurn?.path === location.pathname ? lastTurn : null;
    const score = turn?.score && Math.round(turn.score.score * 100);
    chip.textContent = turn?.score ? (turn.score.scorer === 'rules' ? 'EasyAI' : 'Jev') + ' · ' + score + '/100' :
        turn?.keyRequired ? 'Connect Jev' : turn?.error ? 'Jev · Unavailable' : turn?.pending ? 'Jev · Scoring…' : 'EasyAI';
    chip.setAttribute('aria-expanded', String(expanded));
    panel.hidden = !expanded;
    feedback.replaceChildren();
    jev.update();
    if (!expanded) return;
    if (!turn) return;
    const summary = element('div', 'sent-summary');
    summary.append(element('strong', '', 'Last sent'), element('strong', 'sent-score',
        turn.score ? score + '/100' : turn.pending ? 'Scoring…' : 'Awaiting score'));
    feedback.append(summary);
    if (turn.error) feedback.append(element('p', '', turn.error));
    if (turn.score?.tips.length) feedback.append(element('p', '', turn.score.tips[0]));
    if (turn.analysis || turn.score?.tips.length > 1) {
        const details = element('details', 'explanation');
        details.append(element('summary', '', 'Report details'));
        for (const tip of turn.score?.tips.slice(1) || []) details.append(element('p', '', tip));
        if (turn.analysis) {
            const { tokens_in, tokens_out } = turn.analysis;
            details.append(element('strong', '', turn.counted ? 'Completed reply' : 'Expected reply'),
                element('p', '', tokens_in.toLocaleString() + ' input + ' + tokens_out.toLocaleString()
                + (turn.counted ? ' reply tokens' : ' predicted reply tokens')));
            const values = element('dl');
            for (const [label, value] of resourceMetrics(turn.analysis)) {
                values.append(element('dt', '', label), element('dd', '', value));
            }
            details.append(values);
        }
        feedback.append(details);
    }
}

function readDraft() {
    return (editor?.value ?? editor?.innerText ?? '').trim();
}

function position(rect) {
    const margin = 8;
    const gap = 6;
    const chipHeight = chip.getBoundingClientRect().height;
    const spaceAbove = Math.max(0, rect.top - margin);
    const spaceBelow = Math.max(0, innerHeight - rect.bottom - margin);
    const below = spaceAbove < chipHeight + gap + 65 && spaceBelow > spaceAbove;
    const anchor = below
        ? Math.min(innerHeight - margin - chipHeight, Math.max(margin, rect.bottom + gap))
        : Math.max(margin + chipHeight, Math.min(innerHeight - margin, rect.top - gap));

    host.style.right = Math.max(margin, Math.min(innerWidth - widget.getBoundingClientRect().width - margin, innerWidth - rect.right)) + 'px';
    host.style.top = below ? anchor + 'px' : 'auto';
    host.style.bottom = below ? 'auto' : innerHeight - anchor + 'px';
    widget.style.flexDirection = below ? 'column-reverse' : 'column';
    const panelSpace = below ? innerHeight - margin - anchor - chipHeight - gap : anchor - margin - chipHeight - gap;
    host.style.setProperty('--panel-height', Math.max(0, Math.min(340, panelSpace)) + 'px');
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
        if (editor) editorResizeObserver.observe(editor);
        expanded = false;
        composing = false;
        render();
    }
    if (!editor) {
        host.remove();
        return;
    }
    if (!host.isConnected) document.body.append(host);
    position(editor.getBoundingClientRect());
    jev.update();
}

function requestRefresh() {
    if (enabled && !frame) frame = requestAnimationFrame(refresh);
}
const observer = new MutationObserver(requestRefresh);

function setEnabled(value) {
    if (enabled === value) return;
    enabled = value;
    if (value) {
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
        for (const stop of watchers) stop();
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
window.addEventListener('focus', refreshKeyStatus);
chip.onclick = () => {
    expanded = !expanded;
    refreshKeyStatus();
    render();
    if (editor) position(editor.getBoundingClientRect());
};
root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && expanded) {
        event.stopPropagation();
        expanded = false;
        render();
        chip.focus();
    }
});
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

// Confirm a send gesture against a new matching user turn before sending any text.
let candidate;
function trackReply(item, read, turn) {
    lastTurn = turn;
    render();
    const saved = extension.runtime.sendMessage(item).then((reply) => {
        if (!turn.counted) showTurn(turn, reply?.receipt?.forecast, false);
        return reply?.receipt;
    }).catch(() => undefined);
    const started = Date.now();
    const timer = setInterval(async () => {
        const reply = read();
        if (reply?.ended || Date.now() - started > 60 * 60 * 1000) return stop();
        if (!reply?.text) return;
        stop();
        const receipt = await saved;
        if (!receipt || !enabled) return;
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
            const turn = { path: location.pathname, score: reviewedScore };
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
for (const name of ['keydown', 'click', 'submit']) document.addEventListener(name, noteSend, true);
