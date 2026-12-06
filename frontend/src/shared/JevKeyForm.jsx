import { useState } from 'react';
import { keyConsole } from './jev-client.js';

export default function JevKeyForm({ connected, extension = false, connect, disconnect, onDone, initialError = '' }) {
    const [editing, setEditing] = useState(!connected || Boolean(initialError));
    const [key, setKey] = useState('');
    const [remember, setRemember] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(initialError);
    const [visible, setVisible] = useState(false);
    async function submit(event) {
        event.preventDefault();
        if (busy || !key.trim()) return;
        setBusy(true);
        setError('');
        try {
            await connect(key.trim(), remember);
            setKey('');
            setVisible(false);
            setEditing(false);
        } catch (reason) {
            setError(reason.message || 'Could not save your key. Try again.');
        } finally {
            setBusy(false);
        }
    }
    async function remove() {
        setBusy(true);
        try {
            await disconnect();
            setKey('');
            setVisible(false);
            setEditing(true);
            setError('');
        } catch {
            setError('Could not remove the saved key. Try again.');
        } finally {
            setBusy(false);
        }
    }
    return <section className="jev-setup">
        <div className={'jev-key-mark' + (!editing ? ' is-connected' : '')} aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                {editing ? <><circle cx="8" cy="9" r="4.3"/><path d="m11.4 12.2 7.5 7.4 2.2-2.2-2.1-2.1-1.6 1.5-2-2 1.4-1.5"/></> : <path d="m5 12 4.5 4.5L19 7"/>}
            </svg>
        </div>
        <h2 id="jev-setup-title">{editing ? (connected ? 'Replace your key' : 'Connect Jev') : 'Jev is connected'}</h2>
        {editing ? <>
            <p className="jev-intro">Use your TypeSafe account to review prompts and conversations.</p>
            <ol className="jev-steps">
                <li><div><h3>Create a TypeSafe key</h3><p>Sign in, create an API key and copy it.</p>
                    <a href={keyConsole} target="_blank" rel="noopener noreferrer">Open API keys <span aria-hidden="true">↗</span></a></div></li>
                <li><div><h3><label htmlFor="jev-personal-key">Paste your API key</label></h3>
                    <form onSubmit={submit}>
                        <div className="jev-key-input">
                            <input id="jev-personal-key" type={visible ? 'text' : 'password'} value={key} required maxLength={2048}
                                autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Your TypeSafe key" disabled={busy}
                                onChange={event => { setKey(event.target.value); setError(''); }} />
                            <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
                        </div>
                        {extension ? <p>Saved in this extension for EasyAI and your enabled chat sites.</p>
                            : <label className="jev-remember"><input type="checkbox" checked={remember} disabled={busy}
                                onChange={event => setRemember(event.target.checked)} />Remember on this device</label>}
                        <p>{!extension && !remember ? 'This tab keeps the key until you close it. ' : ''}EasyAI forwards it to TypeSafe to check access and run your reviews. Reviews can use your TypeSafe credits.
                            {' '}<a href="/privacy.html" target="_blank" rel="noopener">Privacy policy</a></p>
                        {error && <p className="jev-error" role="alert">{error}</p>}
                        <button className="jev-primary" disabled={busy || !key.trim()}>{busy ? 'Checking access…' : 'Check & connect'}</button>
                    </form>
                </div></li>
            </ol>
        </> : <>
            <p className="jev-intro" role="status">{extension ? 'Your key is ready on the EasyAI website and in enabled chats. Enable a chat site from the EasyAI toolbar to review prompts there.' : 'Your key is ready. Return to your draft to run your first review.'}</p>
            {onDone && <button className="jev-primary" type="button" onClick={onDone}>Return to draft</button>}
            <div className="jev-key-tools">
                <button type="button" disabled={busy} onClick={() => {setError(''); setEditing(true);}}>Replace key</button>
                <button type="button" disabled={busy} onClick={remove}>Disconnect</button>
            </div>
            {error && <p className="jev-error" role="alert">{error}</p>}
        </>}
    </section>;
}
