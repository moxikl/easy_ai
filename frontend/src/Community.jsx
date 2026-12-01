import { useState, useEffect } from 'react';
import { fetchCommunity } from './api';

const metrics = {
    prompts: ['Shared prompts', ''],
    input: ['Input tokens', ''],
    output: ['Estimated output', ' tokens'],
    energy: ['Estimated energy', ' Wh'],
    water: ['Estimated water', ' L'],
    cost: ['Electricity cost', ' €'],
};
const format = (v, k) => v.toLocaleString('en', { maximumSignificantDigits: 4 }) + metrics[k][1];

export default function Community() {
    const [days, setDays] = useState(30),
        [result, setResult] = useState(null),
        [error, setError] = useState(false);
    const [metric, setMetric] = useState('prompts'),
        [day, setDay] = useState(null),
        [retry, setRetry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        const update = () =>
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
                });
        update();
        const timer = setInterval(update, 60000);
        return () => {
            controller.abort();
            clearInterval(timer);
        };
    }, [days, retry]);
    const data = result?.days === days ? result : null;
    const maximum = Math.max(0.000001, ...(data?.daily || []).map((d) => d[metric]));
    const active = data?.daily.find((d) => d.day === day);
    return (
        <main className="wrap reading">
            <div className="page-intro">
                <h1>Community impact.</h1>
                <p>Explore the combined footprint of prompts people have chosen to share with EasyAI.</p>
            </div>
            <label>
                Reporting period{' '}
                <select
                    value={days}
                    onChange={(e) => {
                        setDays(Number(e.target.value));
                        setDay(null);
                        setError(false);
                    }}
                >
                    {[7, 30, 90, 365].map((n) => (
                        <option key={n} value={n}>
                            {n} days
                        </option>
                    ))}
                </select>
            </label>
            {error && (
                <p role="alert">
                    Community totals are unavailable.{' '}
                    <button onClick={() => setRetry(retry + 1)}>Retry</button>
                </p>
            )}
            {!data && !error && <p role="status">Loading community totals…</p>}
            {data && (
                <>
                    <section className="community-chart">
                        <label>
                            Daily activity{' '}
                            <select value={metric} onChange={(e) => setMetric(e.target.value)}>
                                {Object.entries(metrics).map(([k, [label]]) => (
                                    <option key={k} value={k}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <strong>{format(data.totals[metric], metric)}</strong>
                        <div className="community-bars">
                            {data.daily.map((d) => (
                                <button
                                    key={d.day}
                                    title={d.day + ' · ' + format(d[metric], metric)}
                                    aria-label={d.day + ' · ' + format(d[metric], metric)}
                                    aria-pressed={day === d.day}
                                    onClick={() => setDay(d.day)}
                                >
                                    <i style={{ height: (100 * d[metric]) / maximum + '%' }} />
                                </button>
                            ))}
                        </div>
                        <p>
                            {active
                                ? active.day + ' · ' + format(active[metric], metric)
                                : data.daily[0].day + ' — ' + data.daily.at(-1).day}{' '}
                            · UTC
                        </p>
                    </section>
                    {!data.totals.prompts && (
                        <p>
                            No contributions in this period yet. Enable community sharing in the extension to
                            contribute future submissions.
                        </p>
                    )}
                    <div className="metric-strip community-totals">
                        {Object.entries(metrics).map(([k, [name]]) => (
                            <div key={k}>
                                <span>{name}</span>
                                <strong>{format(data.totals[k], k)}</strong>
                            </div>
                        ))}
                    </div>
                </>
            )}
            <p className="subtle">
                Figures cover participating submissions only. Output length and resource use are estimates
                from the EasyAI reference model. Electricity cost uses its energy-price benchmark.
            </p>
        </main>
    );
}
