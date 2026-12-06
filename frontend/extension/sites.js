export const sites = {
    'chatgpt.com': {
        name: 'ChatGPT',
        user: '[data-message-author-role="user"]',
        assistant: '[data-message-author-role="assistant"]',
        answer: '.markdown',
        turn: 'article, [data-testid^="conversation-turn-"], section[data-turn]',
        done: '[data-testid="copy-turn-action-button"], [data-testid="good-response-turn-action-button"]',
        generating: '[data-testid="stop-button"], [data-testid="stop-response"]',
        newChat: /^\/(?:g\/[^/]+\/?)?$/,
        selector:
            '#prompt-textarea[contenteditable="true"], textarea#prompt-textarea, [data-composer-markdown][contenteditable="true"][role="textbox"]',
    },
    'claude.ai': {
        name: 'Claude',
        user: '[data-testid="user-message"]',
        assistant: '.font-claude-response, [data-testid="assistant-message"]',
        answer: '.standard-markdown, .progressive-markdown',
        turn: '[data-is-streaming], [data-test-render-count]',
        done: '[data-testid="action-bar-copy"], button[aria-label="Copy response" i]',
        generating: '[data-testid="stop-button"], [data-is-streaming="true"], button[aria-label^="Stop response" i]',
        newChat: /^\/(?:new)?\/?$/,
        selector:
            '[data-testid="chat-input"][contenteditable="true"], [data-testid="chat-input"] [contenteditable="true"], fieldset .ProseMirror[contenteditable="true"], form .ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[aria-label][contenteditable="true"]',
    },
    'gemini.google.com': {
        name: 'Gemini',
        user: 'user-query',
        userText: '.query-text',
        assistant: 'model-response',
        answer: 'message-content, .model-response-text',
        turn: 'model-response',
        done: 'copy-button, .copy-button, button[data-test-id="copy-button"]',
        generating: 'button.stop, .stop-icon, button[aria-label^="Stop response" i]',
        newChat: /^\/(?:u\/\d+\/)?app\/?$/,
        selector: 'rich-textarea [contenteditable="true"], textarea[aria-label="Enter a prompt here"]',
    },
};
// The 1.7.0 switches predate disclosure of automatic prompt transmission.
export const siteKey = (host) => 'allow-prompt-analysis:' + host;

export function hostPatterns(urls) {
    return [...new Set(urls.map(value => {
        const url = new URL(value);
        // Firefox checks requests against the port-free patterns in the manifest.
        return url.protocol + '//' + url.hostname + '/*';
    }))];
}
