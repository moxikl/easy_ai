import { Link } from 'react-router-dom';
import { sources } from './resourceProfile';

const metrics = [
    ['Quality', '0–100',
        'Jev evaluates the goal (40 points), necessary context (30) and expected result (30). A missing goal scores zero. A missing essential input or incompatible requirements cap the score at 40. A short question or an open creative brief can earn 100. If the reader must guess which mechanism or subject you mean, the goal earns partial credit. The score measures clarity; energy use is estimated separately.'],
    ['Tokens', 'Input + output',
        'We count the draft with the GPT-4o tokenizer. The reply estimate uses English and Russian task cues. When it cannot identify the task, it assumes one output token per input token. You can enter an expected reply length in any language. Chat history, hidden reasoning and attachments are outside this scenario.'],
    ['Energy', 'Wh',
        'For a short text exchange we use 0.21 Wh per 1,000 input tokens and 0.60 Wh per 1,000 output tokens. We fitted these rates to two GPT-4o scenarios from Epoch AI. Very long contexts, cached inputs, hardware and batching can change the result substantially.',
        sources.energy, 'Epoch AI energy analysis (2025)'],
    ['Cooling water', 'L',
        'We multiply electricity in kWh by 1.08 L/kWh. This proxy comes from Google’s May 2025 median Gemini text prompt (0.26 mL for 0.24 Wh). It covers freshwater consumed for data-centre cooling. Cooling systems, climate and season affect water use.',
        sources.water, 'Google inference study, table 2 (2025)'],
    ['CO₂ from electricity', 'kg CO₂',
        'We multiply kWh by 0.394 kg CO₂/kWh, the EPA benchmark for electricity delivered on the US grid using 2022 data. Local grids and suppliers differ. This covers electricity generation and excludes hardware manufacturing.',
        sources.carbon, 'EPA calculation for electricity used'],
    ['Electricity cost', 'EUR',
        'We assume €0.15 per kWh to illustrate the cost of the estimated electricity. Provider API charges depend on the model and its separate input and output prices. The extension can estimate those charges using rates you enter.'],
    ['Equivalent Google searches', 'Searches',
        'We divide estimated Wh by 0.3 Wh per search, the figure Google published in 2009, including indexing. This historical comparison illustrates electricity use. Modern searches, especially those with AI answers, can use a different amount.',
        sources.search, 'Google’s search energy estimate (2009)'],
];

export default function Metrics() {
    return (
        <main className="wrap reading metrics-page">
            <header className="page-intro">
                <h1>Read the numbers.</h1>
                <p>How EasyAI scores a draft and estimates the resources behind a reply.</p>
            </header>
            <section className="metric-example" aria-labelledby="example-tokens">
                <div><h2 id="example-tokens">100 tokens in.<br />500 tokens out.</h2>
                    <p>One example text exchange</p></div>
                <dl>
                    <div><dt>Electricity</dt><dd>0.32 Wh</dd></div>
                    <div><dt>Cooling water</dt><dd>0.35 mL</dd></div>
                    <div><dt>CO₂ from electricity</dt><dd>0.13 g</dd></div>
                    <div><dt>Electricity cost</dt><dd>€0.000048</dd></div>
                </dl>
            </section>
            <div className="glossary">
                {metrics.map(([label, unit, text, url, source]) => (
                    <section key={label}>
                        <h2>{label}</h2>
                        <strong>{unit}</strong>
                        <p>{text} {url && <a href={url}>{source}</a>}</p>
                    </section>
                ))}
            </div>
            <Link className="primary" to="/">Analyze a prompt</Link>
        </main>
    );
}
