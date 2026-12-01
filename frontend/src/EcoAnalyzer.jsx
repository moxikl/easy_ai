import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fetchAllData } from './api';

const examples = [
    [
        'Excellent',
        'Compare energy sources',
        'You are an energy analyst. Context: a small Italian municipality is comparing solar and wind power. Analyze both options in a Markdown table with exactly 4 criteria: cost, reliability, land use, and emissions. For example, explain how intermittency affects reliability. End with a recommendation of at most 2 sentences and state your assumptions.',
    ],
    [
        'Good',
        'Summarize an article',
        'Summarize the following article in 5 bullet points for university students. Focus on the main argument, supporting evidence, and conclusion. Keep each bullet under 25 words: [paste article]',
    ],
    ['Average', 'Explain renewables', 'Explain what renewable energy?'],
    ['Poor', 'Ask about energy', 'Tell me about energy.'],
];

export default function EcoAnalyzer() {
    const location = useLocation();
    const [draft, setDraft] = useState(location.state?.draft || '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const input = useRef(null);
    const navigate = useNavigate();
    async function analyze(event) {
        event.preventDefault();
        if (busy || !draft.trim()) return;
        setBusy(true);
        setError('');
        try {
            const data = await fetchAllData(draft);
            navigate('/results', { state: { userQuery: draft, ...data } });
        } catch {
            setError('EasyAI could not reach the analyzer. Your draft is here to try again.');
        } finally {
            setBusy(false);
        }
    }
    const words = draft.trim() ? draft.trim().split(/\s+/).length : 0;
    return (
        <main className="wrap home">
            <section className="cover">
                <div className="cover-copy">
                    <h1>
                        Check your
                        <br />
                        prompt.
                    </h1>
                    <p>
                        Find the words your prompt is missing and see what a response could cost in energy and
                        water.
                    </p>
                </div>
                <div className="folds" aria-hidden="true">
                    {Array.from({ length: 14 }, (_, i) => (
                        <i key={i} style={{ '--i': i }} />
                    ))}
                </div>
            </section>
            <div className="workbench">
                <form className="editor" onSubmit={analyze}>
                    <div className="section-head">
                        <label htmlFor="draft">Your draft</label>
                    </div>
                    <textarea
                        id="draft"
                        ref={input}
                        value={draft}
                        readOnly={busy}
                        onChange={(e) => {
                            setDraft(e.target.value);
                            setError('');
                        }}
                        placeholder="What would you like to ask AI?"
                        onKeyDown={(e) => {
                            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') analyze(e);
                        }}
                    />
                    {error && (
                        <p role="alert" className="error">
                            {error}
                        </p>
                    )}
                    <div className="editor-foot">
                        <span>
                            {words} {words === 1 ? 'word' : 'words'}
                        </span>
                        <button className="primary" disabled={busy || !words}>
                            {busy ? 'Analyzing…' : 'Analyze prompt'}
                        </button>
                    </div>
                </form>
                <aside className="samples">
                    <h2>Try an example</h2>
                    <p>Compare four levels of detail.</p>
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
                </aside>
            </div>
        </main>
    );
}
