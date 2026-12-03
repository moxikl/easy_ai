import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fetchAllData, fetchJevReview, verifyWebsiteKey } from './api';
import JevKeyForm from './JevKeyForm';
import { extensionJev, hasExtensionKeySupport, resolveKeySource, saveWebsiteKey, forgetWebsiteKey } from './website-jev';
import './DraftEditor.css';
import './JevSetup.css';

const examples = [
    [
        'Detailed brief',
        'Compare energy sources',
        'You are an energy analyst. Context: a small Italian municipality is comparing solar and wind power. Analyze both options in a Markdown table with exactly 4 criteria: cost, reliability, land use, and emissions. For example, explain how intermittency affects reliability. End with a recommendation of at most 2 sentences and state your assumptions.',
    ],
    [
        'Missing source text',
        'Summarize an article',
        'Summarize the following article in 5 bullet points for university students. Focus on the main argument, supporting evidence, and conclusion. Keep each bullet under 25 words: [paste article]',
    ],
    ['Short question', 'Explain renewables', 'Explain what renewable energy is.'],
    ['Broad topic', 'Ask about energy', 'Tell me about energy.'],
];

export default function EcoAnalyzer() {
    const location = useLocation();
    const [draft, setDraft] = useState(location.state?.draft || '');
    const [conversation, setConversation] = useState(location.state?.conversation || '');
    const [mode, setMode] = useState(location.state?.mode || 'prompt');
    const session = mode === 'session';
    const text = session ? conversation : draft;
    const [reply, setReply] = useState(location.state?.reply ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const input = useRef(null);
    const navigate = useNavigate();
    const dialog = useRef(null);
    const [keySource, setKeySource] = useState();
    const connected = Boolean(keySource);
    const [setupOpen, setSetupOpen] = useState(false);
    const [keyError, setKeyError] = useState('');
    useEffect(() => {
        let version = 0;
        async function refresh() {
            const id = ++version;
            try {
                const source = await resolveKeySource();
                if (id === version) setKeySource(source);
            } catch (reason) {
                if (id === version) {
                    setKeySource(null);
                    setError(reason.message);
                }
            }
        }
        refresh();
        window.addEventListener('focus', refresh);
        window.addEventListener('storage', refresh);
        document.addEventListener('easyai:ready', refresh);
        return () => {
            version++;
            window.removeEventListener('focus', refresh);
            window.removeEventListener('storage', refresh);
            document.removeEventListener('easyai:ready', refresh);
        };
    }, []);
    async function openSetup(reason = '') {
        setKeyError(reason);
        if (keySource === 'extension' || (!keySource && hasExtensionKeySupport())) {
            try {
                await extensionJev('jev-setup', { replaceKey: Boolean(reason) });
            } catch (failure) { setError(failure.message); }
            return;
        }
        setSetupOpen(true);
        dialog.current.showModal();
    }
    async function analyze(event) {
        event.preventDefault();
        if (busy || keySource === undefined) return;
        if (!connected) { await openSetup(); return; }
        if (!text.trim() || !input.current.form.reportValidity()) return;
        if (Array.from(text.trim()).length > 24000) {
            setError('Use an excerpt of up to 24,000 characters.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            if (session) {
                const sessionReview = await fetchJevReview('session', text.trim(), keySource);
                navigate('/results', { state: { sessionReview, draft, conversation, reply, baseline: location.state?.baseline } });
                return;
            }
            const data = await fetchAllData(draft, reply === '' ? undefined : Number(reply), keySource);
            navigate('/results', { state: { userQuery: draft, reply, conversation, receiptId: crypto.randomUUID(),
                receiptDay: new Date().toISOString().slice(0, 10), baseline: location.state?.baseline, ...data } });
        } catch (error) {
            if ([401, 403].includes(error.status)) await openSetup(error.message);
            setError(error.message || 'Analysis unavailable. Your draft is here to try again.');
        } finally {
            setBusy(false);
        }
    }
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    return (
        <main className="wrap home">
            <section className="cover">
                <div className="cover-copy">
                    <h1>
                        Check your
                        <br />
                        {session ? 'chat.' : 'prompt.'}
                    </h1>
                    <p>
                        {session ? 'Paste a conversation to see how clearly you stated the goal and what the exchange achieved.'
                            : 'Analyze a draft to get feedback from Jev and see its estimated token, energy and water use.'}
                    </p>
                </div>
                <div className="flight" aria-hidden="true">
                    <div className="flight-path" />
                    <div className="paper-plane"><i /><i /><i /></div>
                </div>
            </section>
            <form className="draft-editor" onSubmit={analyze}>
                <div className="draft-heading">
                    <div className="draft-title">
                        <svg className="draft-pencil" width="48" height="44" viewBox="0 0 48 44" fill="none" aria-hidden="true">
                            <path d="M4 35c1 5 10 5 15 1s9-4 12-1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                            <g transform="rotate(39 24 20)" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                                <path d="M19 5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v23l-5 10-5-10z" fill="#e5fc8e" />
                                <path d="M19 9h10M24 10v17" />
                                <path d="m19 28 2.5-1.5L24 28l2.5-1.5L29 28l-5 10z" fill="#fff5da" />
                                <path d="m22 34 2 4 2-4z" fill="currentColor" />
                            </g>
                        </svg>
                        <select aria-label="Text to analyze" value={mode} disabled={busy}
                            onChange={(event) => { setMode(event.target.value); setError(''); }}>
                            <option value="prompt">{location.state?.baseline ? 'Revised draft' : 'Your draft'}</option>
                            <option value="session">Conversation</option>
                        </select>
                    </div>
                    <span className="draft-count">{words} {words === 1 ? 'word' : 'words'}</span>
                </div>
                <textarea
                    id="draft"
                    ref={input}
                    aria-label={session ? 'Conversation to analyze' : 'Your draft'}
                    value={text}
                    readOnly={busy}
                    onChange={(e) => {
                        if (session) setConversation(e.target.value);
                        else setDraft(e.target.value);
                        setError('');
                    }}
                    placeholder={session ? 'Paste the messages from your conversation…' : 'What would you like to ask AI?'}
                    onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') analyze(e);
                    }}
                />
                <div className="draft-controls">
                    {!session && <label className="draft-budget">
                        Expected reply length
                        <span className="draft-token-input">
                            <input type="number" min="0" max="10000000" step="1" value={reply}
                                placeholder="Auto" disabled={busy}
                                onChange={(event) => setReply(event.target.value)} />
                            <span>tokens</span>
                        </span>
                    </label>}
                    <div className="draft-actions">
                        <button disabled={keySource === undefined || busy || (connected && !words)}>
                            {keySource === undefined ? 'Checking connection…' : busy ? 'Analyzing…' : !connected ? 'Connect Jev' : session ? 'Analyze conversation' : 'Analyze prompt'}
                        </button>
                    </div>
                    {error && <p role="alert" className="error">{error}</p>}
                    <p className="draft-disclosure">Submitting sends your {session ? 'excerpt' : 'draft'} to EasyAI and, for Jev reviews, to TypeSafe in the US.
                        {' '}<a href="/privacy.html" target="_blank" rel="noopener">Privacy policy</a>
                        {connected && <> · <button className="jev-manage" type="button" disabled={busy}
                            onClick={() => openSetup()}>Manage key</button></>}</p>
                </div>
            </form>
            <dialog ref={dialog} className="jev-dialog" aria-labelledby="jev-setup-title"
                onClose={() => setSetupOpen(false)}>
                <button className="jev-dismiss" type="button" aria-label="Close setup" onClick={() => dialog.current.close()}>×</button>
                {setupOpen && <JevKeyForm connected={connected} initialError={keyError}
                    connect={async (key, remember) => {
                        await verifyWebsiteKey(key);
                        saveWebsiteKey(key, remember);
                        setKeySource('website');
                        setError('');
                    }}
                    disconnect={() => { forgetWebsiteKey(); setKeySource(null); }}
                    onDone={() => { dialog.current.close(); input.current?.focus(); }} />}
            </dialog>
            {!session && <aside className="samples">
                <h2>Try an example</h2>
                <div className="sample-deck">
                    {examples.map(([level, label, text], i) => (
                        <button
                            type="button"
                            key={level}
                            className="sample"
                            disabled={busy}
                            aria-pressed={draft === text}
                            onClick={() => {
                                setDraft(text);
                                setError('');
                                input.current?.focus();
                            }}
                        >
                            <span className={'swatch tone-' + i} aria-hidden="true" />
                            <span>
                                {label}
                                <small>{level}</small>
                            </span>
                            <b aria-hidden="true">↗</b>
                        </button>
                    ))}
                </div>
            </aside>}
        </main>
    );
}
