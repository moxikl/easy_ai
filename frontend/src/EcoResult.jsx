import { Link, useLocation } from 'react-router-dom';
import { resourceMetrics } from './analysis-client';

export default function EcoResult() {
    const { state } = useLocation();
    if (!state?.scoreData || !state.analysisData)
        return (
            <main className="wrap reading">
                <h1>Your report</h1>
                <p>Analyze a prompt to see its score and resource estimates.</p>
                <Link className="primary" to="/">
                    Open analyzer
                </Link>
            </main>
        );
    const { scoreData, analysisData, userQuery } = state;
    const score = Math.round(scoreData.score * 100);
    return (
        <main className="wrap reading">
            <header className="report-top">
                <h1>Draft report.</h1>
                <Link className="secondary" to="/" state={{ draft: userQuery }}>
                    Edit draft
                </Link>
            </header>
            <div className="report-grid">
                <section className="score-box">
                    <h2>Prompt quality</h2>
                    <div className="big-score">
                        {score}
                        <small>/100</small>
                    </div>
                    <meter min="0" max="100" value={score} aria-label="Prompt quality" />
                    <strong>{scoreData.label}</strong>
                </section>
                <section className="tips-box">
                    <h2>Writing feedback</h2>
                    {scoreData.tips.length ? (
                        <ul>
                            {scoreData.tips.map((tip) => (
                                <li key={tip}>{tip}</li>
                            ))}
                        </ul>
                    ) : (
                        <p>No improvement tips for this draft.</p>
                    )}
                </section>
            </div>
            <section className="report-section">
                <h2>Estimated resources</h2>
                <div className="metric-strip">
                    {resourceMetrics(analysisData).map(([label, value]) => (
                        <div key={label}>
                            <span>{label}</span>
                            <strong>{value}</strong>
                        </div>
                    ))}
                </div>
                <p className="subtle">
                    Model profile · {analysisData.model_id} /{' '}
                    {analysisData.task_type?.toLowerCase().replaceAll('_', ' ')}
                </p>
                <p className="subtle">
                    {analysisData.tokens_in} input tokens + {analysisData.tokens_out} estimated output tokens
                    · {analysisData.joule_total} joules
                </p>
            </section>
            <section className="report-section">
                <h2>Your prompt</h2>
                <blockquote>{userQuery}</blockquote>
            </section>
            <div className="actions">
                <Link className="primary" to="/">
                    New analysis
                </Link>
                <button className="secondary" onClick={() => window.print()}>
                    Print or save PDF
                </button>
            </div>
        </main>
    );
}
