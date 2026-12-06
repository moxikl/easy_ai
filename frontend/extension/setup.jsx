import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import JevKeyForm from '../src/shared/JevKeyForm.jsx';
import { verifyJevKey } from '../src/shared/jev-client.js';
import { readKey, saveKey, forgetKey } from './jev-key.js';

export default function Setup({ initial }) {
    const [connected, setConnected] = useState(initial);
    const fromDraft = ['#return', '#replace'].includes(location.hash);
    return <JevKeyForm extension connected={connected}
        initialError={initial && location.hash === '#replace' ? 'Check your TypeSafe access or connect a new key.' : ''}
        onDone={fromDraft ? async () => {
            const api = globalThis.browser ?? globalThis.chrome;
            const tab = await api.tabs.getCurrent();
            if (tab) await api.tabs.remove(tab.id);
        } : undefined}
        connect={async key => {
            await verifyJevKey(EASYAI_REVIEW_URL, key);
            await saveKey(key);
            setConnected(true);
        }}
        disconnect={async () => { await forgetKey(); setConnected(false); }} />;
}

const root = createRoot(document.getElementById('jev-root'));
readKey().then(key => root.render(<Setup initial={Boolean(key)} />),
    () => root.render(<p role="alert">Could not open extension storage. Reopen this page to try again.</p>));
