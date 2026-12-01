export const sites = {
    'chatgpt.com': {
        name: 'ChatGPT',
        selector:
            '#prompt-textarea[contenteditable="true"], textarea#prompt-textarea, [data-composer-markdown][contenteditable="true"][role="textbox"]',
    },
    'claude.ai': {
        name: 'Claude',
        selector:
            '[data-testid="chat-input"][contenteditable="true"], [data-testid="chat-input"] [contenteditable="true"], fieldset .ProseMirror[contenteditable="true"], form .ProseMirror[contenteditable="true"], div.tiptap.ProseMirror[aria-label][contenteditable="true"]',
    },
    'gemini.google.com': {
        name: 'Gemini',
        selector: 'rich-textarea [contenteditable="true"], textarea[aria-label="Enter a prompt here"]',
    },
};
export const siteKey = (host) => 'enabled:' + host;
