import { Link } from 'react-router-dom';

const metrics = [
    [
        'Quality',
        '0–100',
        'The trained model looks for structure in your draft, including a clear task, context, examples and constraints. Its score is a guide for revision.',
    ],
    [
        'Tokens',
        'Input + output',
        'EasyAI counts the input tokens and estimates response length from the type of task. Both contribute to the resource estimates.',
    ],
    [
        'Energy',
        'Wh',
        'Total tokens, energy per token and the model profile determine estimated electricity use. The report also shows the equivalent in joules.',
    ],
    [
        'Water',
        'L',
        'The estimator uses a baseline of 7.5 milliliters per processed token. Actual water use depends on the equipment, cooling system and location.',
    ],
    [
        'Electricity cost',
        'EUR',
        'The estimate multiplies energy in kilowatt-hours by a benchmark electricity price of €0.15 per kilowatt-hour.',
    ],
    [
        'Task & model',
        'Profile',
        'The analyzer classifies the request into tasks such as translation, summarization or coding. A reference model supplies the calculation parameters.',
    ],
];
export default function Metrics() {
    return (
        <main className="wrap reading">
            <header className="page-intro">
                <h1>Read the numbers.</h1>
                <p>
                    Use these estimates to compare drafts. The model, hardware, location and length of the
                    actual response all affect resource use.
                </p>
            </header>
            <div className="glossary">
                {metrics.map(([label, unit, text]) => (
                    <section key={label}>
                        <h2>{label}</h2>
                        <strong>{unit}</strong>
                        <p>{text}</p>
                    </section>
                ))}
            </div>
            <Link className="primary" to="/">
                Analyze a prompt
            </Link>
        </main>
    );
}
