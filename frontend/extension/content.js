import { sites, siteKey } from './sites';
import { resourceMetrics } from '../src/analysis-client';
import styles from './inline.css';

const extension = globalThis.browser ?? globalThis.chrome;

const { selector } = sites[location.hostname];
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
let timer;
let generation = 0;
let inFlight = false;
let draft = '';
let state = 'empty';
let result;

function render() {
    const score = result && Math.round(result.scoreData.score * 100);
    chip.textContent =
        state === 'ready'
            ? 'EasyAI · ' + score + '/100'
            : state === 'loading'
              ? 'EasyAI · Checking…'
              : state === 'error'
                ? 'EasyAI · Retry'
                : 'EasyAI';
    chip.setAttribute('aria-expanded', String(expanded));
    panel.hidden = !expanded;
    panel.replaceChildren();
    if (!expanded) return;
    if (state !== 'ready') {
        const text = {
            empty: 'Start a prompt to see its score.',
            typing: 'Your score updates after you pause.',
            loading: 'Checking this draft…',
            error: 'The analyzer could not finish this draft.',
        };
        panel.append(element('h2', 'title', 'Prompt feedback'), element('p', '', text[state]));
        if (state === 'error') {
            const retry = element('button', 'retry', 'Try again');
            retry.onclick = () => schedule(true);
            panel.append(retry);
        }
        return;
    }
    panel.append(
        element('h2', 'title', 'Prompt quality'),
        element('div', 'score', score + '/100'),
        element('p', 'rating', result.scoreData.label),
    );
    const task = result.analysisData.task_type;
    const multiStep =
        /\b(prove|debug|trade.?offs?|contradictions?|audit)\b|докажи|противореч|отлад|компромисс/i.test(
            draft,
        );
    const reason =
        multiStep || task === 'ANALYSIS'
            ? [
                  'Reasoning model · deeper thinking',
                  'The task involves comparing evidence or checking several steps.',
              ]
            : [
                  'Fast general model · standard thinking',
                  'Try a fast response first for this ' +
                      (task || 'general').toLowerCase().replaceAll('_', ' ') +
                      ' task.',
              ];
    panel.append(element('strong', '', reason[0]), element('p', '', reason[1]));
    const tips = element('ul');
    for (const tip of result.scoreData.tips) tips.append(element('li', '', tip));
    panel.append(tips.childElementCount ? tips : element('p', '', 'No improvement tips for this draft.'));
    panel.append(element('strong', '', 'Estimated resources'));
    const values = element('dl');
    for (const [label, value] of resourceMetrics(result.analysisData)) {
        values.append(element('dt', '', label), element('dd', '', value));
    }
    panel.append(values);
}

function invalidate() {
    generation++;
    clearTimeout(timer);
    if (inFlight) extension.runtime.sendMessage({ type: 'cancel' }).catch(() => {});
    inFlight = false;
    result = undefined;
}

function readDraft() {
    return (editor?.value ?? editor?.innerText ?? '').trim();
}

function schedule(force = false) {
    if (!enabled || composing || !editor) return;
    const text = readDraft();
    if (!force && text === draft) return;
    invalidate();
    draft = text;
    state = text ? 'typing' : 'empty';
    render();
    if (!text) return;
    const version = generation;
    timer = setTimeout(async () => {
        if (!editor?.isConnected || readDraft() !== text) return;
        state = 'loading';
        inFlight = true;
        render();
        try {
            const reply = await extension.runtime.sendMessage({ type: 'analyze', prompt: text });
            if (version !== generation || readDraft() !== text) return;
            if (!reply?.result) throw new Error('Unavailable');
            result = reply.result;
            state = 'ready';
        } catch {
            if (version !== generation) return;
            state = 'error';
        } finally {
            if (version === generation) {
                inFlight = false;
                render();
            }
        }
    }, 850);
}

function position(rect) {
    const below = rect.top < 70 && innerHeight - rect.bottom > rect.top;
    host.style.right = Math.max(8, Math.min(innerWidth - 120, innerWidth - rect.right)) + 'px';
    host.style.top = below ? Math.max(4, rect.bottom + 5) + 'px' : 'auto';
    host.style.bottom = below ? 'auto' : Math.max(4, innerHeight - rect.top + 5) + 'px';
    widget.style.flexDirection = below ? 'column-reverse' : 'column';
    host.style.setProperty(
        '--panel-height',
        Math.min(340, Math.max(65, (below ? innerHeight - rect.bottom : rect.top) - 45)) + 'px',
    );
}

function refresh() {
    frame = 0;
    if (!enabled) return;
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
        invalidate();
        editor = next;
        draft = '';
        expanded = false;
        composing = false;
        state = 'empty';
        render();
    }
    if (!editor) {
        host.remove();
        return;
    }
    if (!host.isConnected) document.body.append(host);
    position(editor.getBoundingClientRect());
    schedule();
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
        observer.disconnect();
        invalidate();
        host.remove();
        editor = null;
        draft = '';
    }
}
chip.onclick = () => {
    expanded = !expanded;
    render();
};
root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && expanded) {
        event.stopPropagation();
        expanded = false;
        render();
        chip.focus();
    }
});
document.addEventListener(
    'input',
    (event) => {
        if (editor?.contains(event.target) && !event.isComposing) schedule();
    },
    true,
);
document.addEventListener(
    'compositionstart',
    (event) => {
        if (editor?.contains(event.target)) {
            composing = true;
            invalidate();
            draft = '';
        }
    },
    true,
);
document.addEventListener(
    'compositionend',
    (event) => {
        if (editor?.contains(event.target)) {
            composing = false;
            schedule(true);
        }
    },
    true,
);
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

// Pair a send gesture with a cleared composer. Edits and analysis retries never create history.
let candidate;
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
    const original = editor;
    const item = {
        type: 'submitted',
        id: crypto.randomUUID(),
        prompt,
        analysis: prompt === draft ? result?.analysisData : null,
    };
    candidate = item;
    const until = Date.now() + 1800;
    function confirm() {
        if (candidate !== item) return;
        if (enabled && (!original.isConnected || !(original.value ?? original.innerText).trim())) {
            extension.runtime.sendMessage(item).catch(() => {});
        } else if (Date.now() < until) {
            setTimeout(confirm, 60);
            return;
        }
        candidate = null;
    }
    setTimeout(confirm, 0);
}
for (const name of ['keydown', 'click', 'submit']) document.addEventListener(name, noteSend, true);
