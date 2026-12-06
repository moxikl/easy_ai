import { glassSprite, resourceMetrics, water } from '../src/shared/impactScale.js';
import emptyGlass from '../public/pixel/water-empty.png';
import quarterGlass from '../public/pixel/water-quarter.png';
import halfGlass from '../public/pixel/water-half.png';
import fullGlass from '../public/pixel/water-full.png';

const glassImages = {
    'water-empty': emptyGlass,
    'water-quarter': quarterGlass,
    'water-half': halfGlass,
    'water-full': fullGlass,
};

export function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

export function createWaterMeter() {
    const meter = element('span', 'water-meter');
    const glass = element('img', 'water-glass');
    glass.alt = '';
    const amount = element('span', 'water-amount');
    meter.append(glass, amount);

    const summary = element('div', 'water-summary');
    const summaryGlass = glass.cloneNode();
    const caption = element('div', 'water-caption');
    caption.append(
        element('strong', '', 'Cooling water this session'),
        element('small', '', 'Tab estimate · 250 mL per glass'),
    );
    const summaryAmount = element('strong', 'water-amount');
    summary.append(summaryGlass, caption, summaryAmount);

    let level;
    function update(liters) {
        const nextLevel = glassSprite(liters);
        if (level !== nextLevel) {
            level = nextLevel;
            glass.src = summaryGlass.src = glassImages[level];
        }
        const value = liters ? water(liters) : '0 mL';
        amount.textContent = summaryAmount.textContent = value;
        return value;
    }

    return { meter, summary, update };
}

function scoreText(turn) {
    return Math.round(turn.score.score * 100) + '/100';
}

export function chipLabel(turn) {
    if (turn?.score) {
        const scorer = turn.score.scorer === 'rules' ? 'EasyAI' : 'Jev';
        return scorer + ' · ' + scoreText(turn);
    }
    if (turn?.keyRequired) return 'Connect Jev';
    if (turn?.error) return 'Jev · Unavailable';
    if (turn?.pending) return 'Jev · Scoring…';
    return 'EasyAI';
}

function renderAnalysis(details, { analysis, counted }) {
    const input = analysis.tokens_in.toLocaleString();
    const output = analysis.tokens_out.toLocaleString();
    const suffix = counted ? ' reply tokens' : ' predicted reply tokens';
    const values = element('dl');
    for (const [label, value] of resourceMetrics(analysis)) {
        values.append(element('dt', '', label), element('dd', '', value));
    }
    details.append(
        element('strong', '', counted ? 'Completed reply' : 'Expected reply'),
        element('p', '', input + ' input + ' + output + suffix),
        values,
    );
}

export function renderSentReport(feedback, turn) {
    feedback.replaceChildren();
    if (!turn) return;

    const summary = element('div', 'sent-summary');
    const status = turn.pending ? 'Scoring…' : 'Awaiting score';
    summary.append(
        element('strong', '', 'Last sent'),
        element('strong', 'sent-score', turn.score ? scoreText(turn) : status),
    );
    feedback.append(summary);
    if (turn.error) feedback.append(element('p', '', turn.error));

    const [firstTip, ...otherTips] = turn.score?.tips || [];
    if (firstTip !== undefined) feedback.append(element('p', '', firstTip));
    if (!turn.analysis && !otherTips.length) return;

    const details = element('details', 'explanation');
    details.append(element('summary', '', 'Report details'));
    for (const tip of otherTips) details.append(element('p', '', tip));
    if (turn.analysis) renderAnalysis(details, turn);
    feedback.append(details);
}
