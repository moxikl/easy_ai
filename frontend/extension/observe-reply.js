// Bind the receipt to the newly rendered user turn, even when two prompts have identical text.
const normalize = (text) => text.replace(/\s+/gu, ' ').trim();
const controls = 'button, [role="button"], [aria-hidden="true"], [hidden], script, style';

function visibleText(node) {
    if (node.matches(controls) || !node.getClientRects().length) return '';
    if (!node.querySelector(controls)) return node.innerText || '';
    return Array.from(node.childNodes, (child) => {
        if (child.nodeType === Node.TEXT_NODE) return child.textContent;
        if (child.nodeType !== Node.ELEMENT_NODE || child.matches(controls) || !child.getClientRects().length) return '';
        const value = visibleText(child);
        return getComputedStyle(child).display.startsWith('inline') ? value : '\n' + value + '\n';
    }).join('').trim();
}

function outermost(nodes) {
    return nodes.filter((node) => !nodes.some((other) => other !== node && other.contains(node)));
}

export function visibleConversation(site) {
    const turns = outermost(Array.from(document.querySelectorAll(site.user + ', ' + site.assistant)));
    return turns.map(node => {
        const user = node.matches(site.user);
        const selector = user ? site.userText : site.answer;
        const parts = selector ? outermost(Array.from(node.querySelectorAll(selector))) : [];
        const text = (parts.length ? parts : [node]).map(visibleText).filter(Boolean).join('\n\n').trim();
        return text ? (user ? 'User: ' : 'Assistant: ') + text : '';
    }).filter(Boolean).join('\n\n');
}

export function observeReply(site, prompt) {
    const previous = document.querySelectorAll(site.user);
    const previousLast = previous[previous.length - 1];
    let path = location.pathname;
    let user;
    let userIndex;
    let sawGeneration = false;
    let lastText = '';
    let stableSince = 0;
    const expected = normalize(prompt);

    return function read() {
        if (location.pathname !== path) {
            if (!site.newChat.test(path) || site.newChat.test(location.pathname)) return { ended: true };
            path = location.pathname;
        }
        const turns = Array.from(document.querySelectorAll(site.user + ', ' + site.assistant));
        if (!user?.isConnected) {
            const users = turns.filter((node) => node.matches(site.user));
            const start = previousLast?.isConnected ? users.indexOf(previousLast) + 1 : previous.length;
            const candidates = userIndex === undefined ? users.slice(start) : users.slice(userIndex, userIndex + 1);
            user = candidates.find((node) => {
                const body = (site.userText && node.querySelector(site.userText)) || node;
                return normalize(visibleText(body)) === expected;
            });
            if (user) userIndex = users.indexOf(user);
        }
        if (!user) return;
        const following = turns.slice(turns.indexOf(user) + 1);
        const next = following.findIndex((node) => node.matches(site.user));
        const generating = next < 0 && Array.from(document.querySelectorAll(site.generating))
            .some((node) => node.getClientRects().length);
        if (generating) {
            sawGeneration = true;
            stableSince = 0;
            return { submitted: true };
        }
        const replies = outermost(next < 0 ? following : following.slice(0, next));
        const last = replies.at(-1);
        if (!last) return { submitted: true };
        const container = last.closest(site.turn) || last;
        if (next < 0 && !sawGeneration && !container.querySelector(site.done)
            && !container.matches('[data-is-streaming="false"]')) return { submitted: true };
        const text = replies.flatMap((node) => {
            const parts = outermost(Array.from(node.querySelectorAll(site.answer)));
            return (parts.length ? parts : [node]).map(visibleText);
        }).join('\n\n').trim();
        if (!text) return { submitted: true };
        if (lastText !== text || !stableSince) {
            lastText = text;
            stableSince = Date.now();
        }
        if (Date.now() - stableSince >= 500) return { submitted: true, text };
        return { submitted: true };
    };
}
