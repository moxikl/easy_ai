import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { fetchAllData, fetchJevReview, verifyWebsiteKey } from '../../app/api.js';
import PixelIcon from '../../components/PixelIcon.jsx';
import Sprite from '../../components/Sprite.jsx';
import PageBanner from '../../components/PageBanner.jsx';
import JevKeyForm from '../../shared/JevKeyForm.jsx';
import { extensionJev, hasExtensionKeySupport, resolveKeySource, saveWebsiteKey, forgetWebsiteKey } from '../../app/website-jev.js';
import './DraftEditor.css';
import '../../shared/JevSetup.css';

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
                navigate('/results', { state: { sessionReview, draft, conversation, baseline: location.state?.baseline } });
                return;
            }
            const data = await fetchAllData(draft, keySource);
            navigate('/results', { state: { userQuery: draft, conversation, receiptId: crypto.randomUUID(),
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
        <main className={session ? "wrap home conversation" : "wrap home"}>
            <PageBanner title={session ? 'Chat analyzer' : 'Prompt analyzer'} art="globe"
                description={session ? 'Review a conversation with Jev to see how clearly you stated the goal and what the exchange achieved.'
                    : 'Review your draft with Jev and explore the energy, water and carbon behind an AI reply.'}>
                <div className="cover-metrics" aria-label="Explore the metrics">
                    <Link to="/metrics#energy"><PixelIcon name="energy" /> Energy</Link>
                    <Link to="/metrics#water"><PixelIcon name="water" /> Water</Link>
                    <Link to="/metrics#carbon"><PixelIcon name="leaf" /> CO₂</Link>
                </div>
            </PageBanner>
            <form className="draft-editor" onSubmit={analyze}>
                <div className="draft-heading">
                    <h2><PixelIcon name="terminal" size={22} /> Prompt editor</h2>
                    <span className="window-lights" aria-hidden="true"><i /><i /><i /></span>
                </div>
                <div className="editor-body">
                    <div className="editor-toolbar">
                        <div className="mode-switch" role="group" aria-label="Text to analyze">
                            {[['prompt', location.state?.baseline ? 'Revised draft' : 'Prompt'], ['session', 'Conversation']].map(([value, label]) =>
                                <button key={value} type="button" aria-pressed={mode === value} disabled={busy}
                                    onClick={() => { setMode(value); setError(''); }}>{label}</button>)}
                        </div>
                        <span className="draft-count quantity">{words} {words === 1 ? 'word' : 'words'}</span>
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
                </div>
                <div className="draft-controls">
                    <div className="draft-actions">
                        <button disabled={keySource === undefined || busy || (connected && !words)}>
                            {keySource === undefined ? 'Checking connection…' : busy ? 'Analyzing…' : !connected ? 'Connect Jev' : session ? 'Analyze conversation' : 'Analyze prompt'} <PixelIcon name="arrow" />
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
                <h2><PixelIcon name="examples" size={22} /> Example prompts</h2>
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
                            <span className="sample-art">
                                <Sprite name={['solar', 'water-half', 'tree', 'plant'][i]} />
                            </span>
                            <span>
                                <span className="sample-title">{label}<PixelIcon name="arrow" /></span>
                                <small>{level}</small>
                            </span>
                        </button>
                    ))}
                </div>
            </aside>}
        </main>
    );
}
