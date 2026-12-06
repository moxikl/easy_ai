import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { estimateAnalysis, resources } from '../../shared/resourceProfile.js';
import Sprite from '../../components/Sprite.jsx';
import JevFindings from './JevFindings.jsx';

import { energy, fullNumber, glassSprite, number, resourceMetrics } from '../../shared/impactScale.js';

function draftValue(value, unit) {
    return unit === 'Wh' ? energy(value) : number(value) + ' ' + unit;
}

const receiptMessages = {
    absent: 'To include this report in Impact, enable the EasyAI extension on this site.',
    pending: 'Sending usage estimates to Impact…',
    off: 'To share this report, enable Community totals and grant site access in the extension.',
    sent: 'This report is included in Impact.',
    queued: 'Your extension queued this estimate and will retry delivery.',
    failed: 'Impact could not confirm this report.',
};

function ReportReceipt({ id, day, analysis }) {
    const [status, setStatus] = useState('pending');
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        if (!id) return;
        function send() {
            if (!document.documentElement.dataset.easyaiInstalled) {
                setStatus('absent');
                return;
            }
            setStatus('pending');
            const { tokens_in, tokens_out, ewk_wh, water_liters, costs_euro } = analysis;
            document.dispatchEvent(
                new CustomEvent('easyai:report', {
                    detail: JSON.stringify({
                        id, day,
                        analysis: { tokens_in, tokens_out, ewk_wh, water_liters, costs_euro },
                    }),
                }),
            );
        }
        let timer = setTimeout(() => setStatus((s) => (s === 'pending' ? 'failed' : s)), 15000);
        const receive = (event) => {
            const reply = JSON.parse(event.detail);
            if (reply.id === id && Object.hasOwn(receiptMessages, reply.status)) {
                clearTimeout(timer);
                setStatus(reply.status);
            }
        };
        document.addEventListener('easyai:receipt', receive);
        document.addEventListener('easyai:ready', send, { once: true });
        send();
        return () => {
            clearTimeout(timer);
            document.removeEventListener('easyai:ready', send);
            document.removeEventListener('easyai:receipt', receive);
        };
    }, [id, day, analysis, attempt]);
    if (!id) return null;
    return (
        <p role="status">
            {receiptMessages[status]}{' '}
            {status === 'absent' && <Link to="/about#extension">Set up the extension</Link>}{' '}
            {['failed', 'queued', 'off'].includes(status) && (
                <button onClick={() => setAttempt((a) => a + 1)}>Retry</button>
            )}{' '}
            <Link to="/community">View Impact</Link>
        </p>
    );
}

export default function EcoResult() {
    const { state } = useLocation();
    if (state?.sessionReview) {
        const { sessionReview, conversation, draft, baseline } = state;
        return (
            <main className="wrap reading report-page">
                <header className="report-top">
                    <h1>Chat report.</h1>
                    <Link className="secondary" to="/" state={{ mode: 'session', conversation, draft, baseline }}>
                        Edit conversation
                    </Link>
                </header>
                <section className="report-section">
                    <h2>Feedback from Jev</h2>
                    <JevFindings findings={sessionReview.findings} />
                    {Number.isSafeInteger(sessionReview.input_tokens) && <p className="subtle">
                        This review used {sessionReview.input_tokens.toLocaleString()} input tokens
                        {' '}(about ${(sessionReview.input_tokens * 0.042 / 1e6).toFixed(6)} at the <a href="https://docs.typesafe.ai/models">TypeSafe API rate</a>).
                    </p>}
                </section>
            </main>
        );
    }
    if (!state?.scoreData || !state.analysisData)
        return (
            <main className="wrap reading report-page">
                <h1>Your report</h1>
                <p>Analyze a prompt to see its score and resource estimates.</p>
                <Link className="primary" to="/">
                    Open analyzer
                </Link>
            </main>
        );
    const { scoreData, userQuery } = state;
    const feedback = scoreData.findings?.length ? scoreData.findings.map(({ finding }) => finding) : scoreData.tips;
    const specifiedReply = state.reply != null && state.reply !== '';
    const analysisData = estimateAnalysis(state.analysisData);
    const score = Math.round(scoreData.score * 100);
    const baseline = state.baseline && {
        ...state.baseline,
        values: [...state.baseline.values.slice(0, 3), resources(state.baseline.values[1], state.baseline.values[2]).energy],
    };
    const comparison = [
        ['Prompt score', score, 'points'],
        ['Input', analysisData.tokens_in, 'tokens'],
        ['Estimated reply', analysisData.tokens_out, 'tokens'],
        ['Estimated energy', analysisData.ewk_wh, 'Wh'],
    ];
    const resourceArt = { Energy: 'plant', 'Cooling water': glassSprite(analysisData.water_liters), 'CO₂ from electricity': 'tree' };
    const firstDraft = baseline || { prompt: userQuery, values: comparison.map(([, current]) => current) };
    return (
        <main className="wrap reading report-page">
            <header className="report-top">
                <h1>Draft report.</h1>
                <Link className="secondary" to="/" state={{ draft: userQuery, conversation: state.conversation, baseline: firstDraft }}>
                    Revise and compare
                </Link>
            </header>
            {baseline && (
                <section className="revision" aria-labelledby="revision-title">
                    <h2 id="revision-title">What changed?</h2>
                    <table>
                        <thead><tr><th scope="col">Measure</th><th scope="col">First draft</th><th scope="col">This draft</th></tr></thead>
                        <tbody>{comparison.map(([label, current, unit], index) => (
                            <tr key={label}><th scope="row">{label}</th>
                                <td className="quantity" title={fullNumber(baseline.values[index]) + ' ' + unit}>{draftValue(baseline.values[index], unit)}</td>
                                <td className="quantity" title={fullNumber(current) + ' ' + unit}>{draftValue(current, unit)}</td></tr>
                        ))}</tbody>
                    </table>
                    <details><summary>Read your first draft</summary><blockquote>{baseline.prompt}</blockquote></details>
                    <p>Which version gives the reader enough detail for the task?</p>
                </section>
            )}
            <div className="report-grid">
                <section className="score-box" data-tone={scoreData.verdict?.tone}>
                    <h2>Prompt quality{scoreData.scorer === 'rules' ? '' : ' · Jev'}</h2>
                    <div className="score-stub">
                        <Sprite name={scoreData.verdict?.tone === 'fix' || score === 0 ? 'bare-tree' : scoreData.verdict?.tone === 'good' ? 'tree' : 'terra'} animated />
                        <div className="big-score quantity">{score}<small>/100</small></div>
                    </div>
                    <strong>{scoreData.verdict?.title || scoreData.label}</strong>
                    {scoreData.verdict?.detail && !feedback?.includes(scoreData.verdict.detail) && <p>{scoreData.verdict.detail}</p>}
                    {scoreData.score_note && <p className="subtle">{scoreData.score_note}</p>}
                </section>
                <section className="tips-box">
                    <h2>Writing feedback</h2>
                    {scoreData.findings?.length ? <JevFindings findings={scoreData.findings} /> : scoreData.tips.length ? (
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
            <section className="report-section resource-sheet">
                <h2>Estimated resources</h2>
                <ReportReceipt id={state.receiptId} day={state.receiptDay} analysis={analysisData} />
                <div className="metric-strip">
                    {resourceMetrics(analysisData).map(([label, value]) => (
                        <div key={label}>
                            {resourceArt[label] && <Sprite className="metric-art" name={resourceArt[label]} />}
                            <span>{label}</span>
                            <strong className="quantity">{value}</strong>
                        </div>
                    ))}
                </div>
                <p className="subtle">
                    Text inference scenario ·{' '}
                    {analysisData.task_type === 'UNCLASSIFIED'
                        ? (specifiedReply ? 'task not recognized · using your specified length' : 'task not recognized · assuming one output token per input token')
                        : analysisData.task_type?.toLowerCase().replaceAll('_', ' ')}
                </p>
                <p className="subtle quantity">
                    {fullNumber(analysisData.tokens_in)} input tokens + {fullNumber(analysisData.tokens_out)} {specifiedReply ? 'specified' : 'estimated'} output tokens
                    · {number(analysisData.joule_total)} joules
                </p>
                <p className="subtle">The search equivalent uses 0.3 Wh per query in 2009. Model, reply length,
                    cooling and the electricity supply can change these estimates. <Link to="/metrics">Formulas and sources</Link></p>
            </section>
            <section className="report-section prompt-excerpt">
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
