import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ImpactGrove from './ImpactGrove.jsx';
import PageBanner from '../../components/PageBanner.jsx';
import { fetchCommunity } from '../../app/api.js';
import { demoImpact, defaultDemoTokens } from './demoImpact.js';
import { number, fullNumber, energy, water, cost, scaleCeiling } from '../../shared/impactScale.js';

const metrics = {
    tokens: 'All tokens',
    agent_input: 'Agent input tokens',
    agent_output: 'Agent output tokens',
    prompts: 'Web and chat reports',
    input: 'Web and chat input tokens',
    output: 'Web and chat reply tokens',
    energy: 'Estimated energy',
    water: 'Estimated water',
    cost: 'Electricity cost',
};
const formatters = { energy, water, cost };
const format = (v, k) => (formatters[k] ?? number)(v);
function detail(v, k) {
    const unit = { energy: ' Wh', water: ' L', cost: ' €', prompts: ' reports' }[k] ?? ' tokens';
    return fullNumber(v) + unit;
}
const agentNames = { codex: 'Codex', 'claude-code': 'Claude Code', opencode: 'OpenCode' };
function value(row, key) {
    if (key === 'tokens') return row.input + row.output + (row.agent_input || 0) + (row.agent_output || 0);
    return row[key] ?? 0;
}

const demoSizes = [1, 1000, 1e5, 1e6, 1e7, 1e9, 1e11, 1e12, 10e12, 100e12];

export default function Community() {
    const [params, setParams] = useSearchParams();
    const demo = params.get('demo') === '1';
    const requestedSize = Number(params.get('tokens'));
    const demoSize = Number.isSafeInteger(requestedSize) && requestedSize >= 1 && requestedSize <= 100e12 ? requestedSize : defaultDemoTokens;
    const sizes = demoSizes.includes(demoSize) ? demoSizes : [...demoSizes, demoSize].sort((a, b) => a - b);
    const [days, setDays] = useState(30),
        [result, setResult] = useState(null),
        [error, setError] = useState(false);
    const [metric, setMetric] = useState('tokens'),
        [day, setDay] = useState(null),
        [retry, setRetry] = useState(0);
    useEffect(() => {
        if (demo) return;
        const controller = new AbortController();
        let pending = false;
        const update = () => {
            if (pending) return;
            pending = true;
            fetchCommunity(days, controller.signal)
                .then((data) => {
                    if (!Array.isArray(data.daily) || !data.totals) throw new Error();
                    if (!controller.signal.aborted) {
                        setResult(data);
                        setError(false);
                    }
                })
                .catch(() => {
                    if (!controller.signal.aborted) setError(true);
                }).finally(() => { pending = false; });
        };
        update();
        const timer = setInterval(() => {
            if (!document.hidden) update();
        }, 5000);
        window.addEventListener('focus', update);
        return () => {
            controller.abort();
            clearInterval(timer);
            window.removeEventListener('focus', update);
        };
    }, [days, retry, demo]);
    const data = demo
        ? demoImpact(days, new Date(), demoSize)
        : result?.days === days
          ? result
          : null;
    const maximum = scaleCeiling(Math.max(0, ...(data?.daily || []).map((d) => value(d, metric))));
    const active = data?.daily.find((d) => d.day === day);
    return (
        <main className="wrap reading impact-page">
            {demo && (
                <div className="demo-banner">
                    <label>Demo volume
                        <select className="quantity" value={demoSize} onChange={(event) => {
                            const next = new URLSearchParams(params);
                            next.set('tokens', event.target.value);
                            setParams(next, { replace: true });
                            setDay(null);
                        }}>
                            {sizes.map((n) => <option key={n} value={n}>{number(n)} {n === 1 ? 'token' : 'tokens'}</option>)}
                        </select>
                    </label>
                    <span>Simulated over 30 days · excluded from community totals</span>
                </div>
            )}
            <PageBanner title="Community impact." art="terra"
                description="Explore the resources behind shared AI tasks, from a browser draft to a coding session.">
                <div className="period-switch" role="group" aria-label="Reporting period">
                    {[7, 30, 90, 365].map((period) => (
                        <label className="period-option" key={period}>
                            <input type="radio" name="reporting-period" value={period} checked={days === period}
                                onChange={() => {
                                    setDays(period);
                                    setDay(null);
                                    setError(false);
                                }} />
                            <span className="quantity">{period} days</span>
                        </label>
                    ))}
                </div>
            </PageBanner>
            {data && (
                <section className="usage-overview" aria-label="Combined usage">
                    <div><h2>Tokens across all sources</h2><strong className="quantity" title={detail(value(data.totals, 'tokens'), 'tokens')}>{number(value(data.totals, 'tokens'))}</strong></div>
                    <dl>
                        <dt>Web and chat tokens</dt><dd className="quantity">{format(data.totals.input + data.totals.output, 'tokens')}</dd>
                        <dt>Reported by coding agents</dt><dd className="quantity">{format((data.totals.agent_input || 0) + (data.totals.agent_output || 0), 'tokens')}</dd>
                    </dl>
                    {Object.keys(data.agent_tokens || {}).length > 0 && <p>
                        {Object.entries(data.agent_tokens).map(([agent, tokens], index) => (
                            <span key={agent}>{index > 0 && ' / '}{agentNames[agent]} · <span className="quantity">{format(tokens, 'tokens')}</span></span>
                        ))}
                    </p>}
                    <Link to="/about#agents">Add a coding session</Link>
                </section>
            )}
            {!demo && error && (
                <p role="alert">
                    {data
                        ? 'Showing the last received totals. The latest refresh failed.'
                        : 'Community totals are unavailable.'}{' '}
                    <button onClick={() => setRetry(retry + 1)}>Retry</button>
                </p>
            )}
            {!data && !error && <p role="status">Loading community totals…</p>}
            {data && (
                <>
                    {data.totals.prompts > 0 ? (
                        <ImpactGrove totals={data.totals} days={days} />
                    ) : (
                        <p className="subtle">Water and electricity estimates appear when a participant shares a web or chat report.</p>
                    )}
                    <section className="community-chart">
                        <h2>Activity by day</h2>
                        <div className="activity-layout">
                            <div className="metric-list" role="group" aria-label="Chart metric">
                                {Object.entries(metrics).map(([key, name]) => (
                                    <label key={key} className="metric-option">
                                        <input type="radio" name="chart-metric" value={key} checked={metric === key}
                                            onChange={() => setMetric(key)} />
                                        <span><i aria-hidden="true" />{name}<b className="quantity">{format(value(data.totals, key), key)}</b></span>
                                    </label>
                                ))}
                            </div>
                            <div className="activity-plot">
                                <h3>{metrics[metric]}</h3>
                                <strong className="quantity">{format(value(data.totals, metric), metric)}</strong>
                                <div className="chart-scale quantity" aria-hidden="true">{maximum > 0 ? format(maximum, metric) : '0'}</div>
                                <div className="chart-scroll" key={days}>
                                    <div className="community-bars">
                                        {data.daily.map((d) => (
                                            <button
                                                key={d.day}
                                                title={d.day + ' · ' + detail(value(d, metric), metric)}
                                                aria-label={d.day + ' · ' + detail(value(d, metric), metric)}
                                                aria-pressed={day === d.day}
                                                onClick={() => setDay(d.day)}
                                            >
                                                {value(d, metric) > 0 && <i style={{ height: (100 * value(d, metric)) / maximum + '%' }} />}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <p aria-live="polite">
                                    {active
                                        ? <>{active.day} · <span className="quantity">{detail(value(active, metric), metric)}</span></>
                                        : data.daily.length ? data.daily[0].day + ' — ' + data.daily.at(-1).day : 'No daily activity'}{' '}
                                    · UTC
                                </p>
                            </div>
                        </div>
                    </section>
                    {!data.totals.prompts && !value(data.totals, 'tokens') && (
                        <p>
                            No contributions in this period yet. Enable community sharing in the extension to
                            contribute future submissions.
                        </p>
                    )}
                </>
            )}
            <p className="subtle">
                Chat reports count the visible reply when available. Other reports use a predicted or specified reply length. Coding agents supply their own token counts.
                Water, electricity and carbon equivalents cover web and chat estimates only.
            </p>
        </main>
    );
}
