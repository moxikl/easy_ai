import healthyTree from '../public/pixel/tree.png';
import bareTree from '../public/pixel/bare-tree.png';
import { visibleConversation } from './observe-reply.js';

const checks = {
    clarity: ['Goal', { clear: ['Clear', 'good'], vague: ['Unclear', 'open'], missing: ['Missing', 'fix'] }],
    inputs: ['Inputs', { sufficient: ['Ready', 'good'], unclear: ['Unclear', 'open'], missing: ['Missing', 'fix'] }],
    result: ['Output', { clear: ['Clear', 'good'], partial: ['Unclear', 'open'], missing: ['Missing', 'fix'], conflict: ['Conflict', 'fix'] }],
    outcome: ['Outcome', { resolved: ['Delivered', 'good'], partial: ['Partial', 'open'], rework: ['Rework', 'fix'], unknown: ['Unknown', 'open'] }],
    fit: ['AI fit', { ai: ['Good fit', 'good'], calculator: ['Calculator', 'alternate'], lookup: ['Lookup', 'alternate'],
        human: ['Human check', 'alternate'], unclear: ['Unclear', 'open'] }],
};

const outcomeTitles = {
    resolved: 'Task complete',
    partial: 'Partly complete',
    rework: 'Rework needed',
    unknown: 'Outcome unclear',
};

function reviewCard(result, chat, element) {
    const card = element('div', 'review-card');
    const findings = result.findings;
    const outcome = findings.find(item => item.criterion === 'outcome');
    const verdict = chat ? {
        title: outcomeTitles[outcome?.choice] || 'Conversation review',
        detail: outcome?.finding,
        tone: checks.outcome[1][outcome?.choice]?.[1] || 'open',
    } : result.verdict || { title: 'Draft review', tone: 'open' };

    const hero = element('div', 'verdict');
    hero.dataset.tone = verdict.tone;
    const head = element('div', 'verdict-head');
    if (verdict.tone === 'good' || verdict.tone === 'fix') {
        const tree = element('img', 'review-tree');
        tree.src = verdict.tone === 'good' ? healthyTree : bareTree;
        tree.alt = '';
        head.append(tree);
    }
    head.append(element('strong', '', verdict.title));
    if (verdict.detail) head.append(element('p', '', verdict.detail));
    const stub = element('div', 'verdict-stub');
    const seal = element('span', 'verdict-seal');
    if (!chat && Number.isFinite(result.score)) {
        const points = Math.round(result.score * 100);
        seal.append(element('b', '', String(points)), element('small', '', '/100'));
        seal.setAttribute('role', 'img');
        seal.setAttribute('aria-label', 'Prompt quality: ' + points + ' out of 100');
    } else {
        seal.append(element('b', 'seal-symbol', { good: '✓', fix: '!', open: '?' }[verdict.tone] || '•'));
        seal.setAttribute('aria-hidden', 'true');
    }
    stub.append(seal);
    hero.append(head, stub);
    card.append(hero);

    const strip = element('div', 'check-strip');
    const hasOutput = findings.some(item => item.criterion === 'result');
    const names = chat ? ['outcome', 'clarity', 'fit'] : ['clarity', 'inputs', hasOutput ? 'result' : 'fit'];
    for (const name of names) {
        const finding = findings.find(item => item.criterion === name);
        const [label, choices] = checks[name];
        const value = choices[finding?.choice];
        if (!value) continue;
        const check = element('div', 'check');
        check.dataset.tone = value[1];
        check.append(element('span', 'check-label', label), element('strong', '', value[0]));
        strip.append(check);
    }
    card.append(strip);
    const fit = findings.find(item => item.criterion === 'fit');
    const showToolTip = !chat && fit && ['calculator', 'lookup', 'human'].includes(fit.choice);
    if (showToolTip) card.append(element('p', 'tool-tip', fit.finding));

    const details = element('details', 'explanation');
    details.append(element('summary', '', chat ? 'Review details' : 'How this draft was rated'));
    for (const item of findings) {
        if (showToolTip && item === fit) continue;
        const title = Number.isFinite(item.earned) ? item.title + ' · ' + item.earned + '/' + item.possible : item.title;
        details.append(element('strong', '', title), element('p', '', item.finding));
    }
    if (result.score_note) {
        details.append(element('p', '', result.score_note));
    }
    if (Number.isSafeInteger(result.input_tokens)) {
        const cost = (result.input_tokens * 0.042 / 1e6).toFixed(6);
        details.append(element('small', '', result.input_tokens.toLocaleString() + ' input tokens · ≈ $' + cost));
    }
    card.append(details);
    return card;
}

export function createJevPanel(site, readDraft, element) {
    const extension = globalThis.browser ?? globalThis.chrome;
    const section = element('section', 'jev');
    const header = element('div', 'review-head');
    const brand = element('strong', 'jev-brand', 'Jev');
    const modes = element('div', 'review-modes');
    modes.setAttribute('role', 'group');
    modes.setAttribute('aria-label', 'Review target');
    const draftMode = element('button', '', 'Draft');
    const chatMode = element('button', '', 'Chat');
    modes.append(draftMode, chatMode);
    header.append(brand, modes);
    const excerpt = element('textarea', 'jev-excerpt');
    excerpt.setAttribute('aria-label', 'Chat excerpt to review');
    excerpt.placeholder = 'Paste or edit the conversation';
    const notice = element('small', 'review-note');
    const action = element('button', 'review-action');
    const output = element('div', 'jev-output');
    output.setAttribute('aria-live', 'polite');
    section.append(header, excerpt, output, action, notice);

    let needsKey = false;
    let rejectedKey = false;
    let chat = false;
    let pending = false;
    let done = false;
    let version = 0;
    let path = location.pathname;
    let draft = '';
    let reviewedScore;
    function sync() {
        const text = chat ? excerpt.value.trim() : draft;
        const tooLong = text.length > 24000;
        modes.dataset.mode = chat ? 'chat' : 'draft';
        draftMode.setAttribute('aria-pressed', String(!chat));
        chatMode.setAttribute('aria-pressed', String(chat));
        excerpt.hidden = !chat || done;
        excerpt.readOnly = pending;
        action.hidden = !needsKey && done && !chat;
        action.disabled = pending || (!needsKey && !done && (!text || tooLong));
        action.classList.toggle('busy', pending);
        action.textContent = needsKey ? 'Connect Jev' : pending ? 'Checking…' : done ? 'Edit excerpt' : chat ? 'Review excerpt' : 'Review draft';
        notice.hidden = done && !needsKey;
        notice.textContent = needsKey ? 'Open EasyAI setup to connect your TypeSafe key.' : tooLong ? 'Select up to 24,000 characters.' :
            !text && !chat ? 'Type a prompt to review it with TypeSafe AI.' :
            'Sends this ' + (chat ? 'excerpt' : 'draft') + ' to EasyAI and TypeSafe for review.';
    }
    function clear() {
        version++;
        reviewedScore = undefined;
        pending = done = false;
        output.replaceChildren();
    }
    function reset() {
        clear();
        excerpt.value = '';
        draft = '';
        chat = false;
        path = location.pathname;
        sync();
    }
    function update() {
        if (path !== location.pathname) reset();
        const current = readDraft();
        if (draft !== current) {
            draft = current;
            if (!chat) clear();
            sync();
        }
    }
    function selectMode(next) {
        if (chat === next) return;
        clear();
        chat = next;
        excerpt.value = chat ? visibleConversation(site) : '';
        sync();
        if (chat) excerpt.focus();
    }
    draftMode.onclick = () => selectMode(false);
    chatMode.onclick = () => selectMode(true);
    excerpt.oninput = () => { clear(); sync(); };
    action.onclick = async event => {
        if (!event.isTrusted || pending) return;
        if (needsKey) {
            try {
                const reply = await extension.runtime.sendMessage({ type: 'jev-setup', replaceKey: rejectedKey });
                if (!reply?.result) throw new Error();
            } catch { output.textContent = 'Open the EasyAI toolbar and choose Set up Jev.'; }
            return;
        }
        update();
        if (done && chat) {
            clear();
            sync();
            excerpt.focus();
            return;
        }
        const text = chat ? excerpt.value.trim() : draft;
        if (!text || text.length > 24000) return;
        clear();
        const id = version;
        const originPath = location.pathname;
        pending = true;
        sync();
        try {
            const reply = await extension.runtime.sendMessage({ type: 'jev-review', mode: chat ? 'session' : 'prompt', text });
            if (id !== version || originPath !== location.pathname) return;
            if (!reply?.result) {
                if ([401, 403].includes(reply?.status)) {
                    needsKey = true;
                    rejectedKey = true;
                }
                throw new Error(reply?.error || 'Jev is unavailable. Try again.');
            }
            output.replaceChildren(reviewCard(reply.result, chat, element));
            if (!chat && Number.isFinite(reply.result.score) && Array.isArray(reply.result.tips)) {
                reviewedScore = reply.result;
            }
            done = true;
        } catch (error) {
            if (id === version && originPath === location.pathname) output.textContent = error.message;
        } finally {
            if (id === version) {
                pending = false;
                sync();
            }
        }
    };
    reset();
    function scoreForDraft(text) {
        return !chat && path === location.pathname && draft === text ? reviewedScore : undefined;
    }
    function setNeedsKey(value) {
        if (!value) rejectedKey = false;
        if (needsKey === value) return;
        needsKey = value;
        clear();
        sync();
    }
    return { section, update, reset, scoreForDraft, setNeedsKey };
}
