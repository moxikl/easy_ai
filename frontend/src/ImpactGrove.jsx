import { useId } from 'react';
import './ImpactGrove.css';
import ImpactComparisons from './ImpactComparisons';
import { carbon, energy, fullNumber, number, treeTime } from './impactScale';

import { sources } from './resourceProfile';
import { forestScale, treesPerHectare } from './forestScale';
import { AreaComparison, ForestLandscape } from './ForestLandscape';

function SingleTree({ months }) {
    const seconds = months * (365 / 12) * 86400;
    const period = seconds < 60 ? 60 : seconds < 3600 ? 3600 : 86400;
    const unit = { 60: '1 minute', 3600: '1 hour', 86400: '1 day' }[period];
    const days = seconds / 86400;
    return <svg className="single-tree" viewBox="0 0 360 146" role="img" aria-label="One urban tree absorbing carbon over time">
        <circle cx="224" cy="47" r="23" fill="#e1c582" />
        <path d="M12 119q66-23 138-5t196-7v21H12Z" fill="#c1d5bc" />
        <path d="M28 119q65-12 126 0t165 0" fill="none" stroke="#88a98c" />
        <ellipse cx="176" cy="122" rx="43" ry="5" fill="#9ab799" />
        <path d="M139 87q-18-6-12-24 2-12 15-16-2-15 12-21 7-15 22-12 19-4 28 15 13 3 14 17 20 9 15 25-2 17-22 19-27 10-72-3Z" fill="#689371" />
        <path d="M177 14q18-4 27 15 13 3 14 17 20 9 15 25-2 17-22 19-15 6-37 5 21-18 17-35 12-19-14-46Z" fill="#487859" />
        <path d="m177 49-2 75h7l-4-75m0 39-23-21m23 10 20-20" stroke="#374f3a" fill="#374f3a" strokeWidth="2" strokeLinejoin="round" />
        {months < 1 && <g transform="translate(280 91)" fill="#345647">
            {days >= 1 ? <>
                <rect x="-24" y="-25" width="48" height="44" rx="4" fill="#f3f5e8" stroke="#79907c" />
                <path d="M-23-15h46m-34-13v8m21-8v8" fill="none" stroke="#638069" strokeWidth="2" />
                {Array.from({ length: 31 }, (_, i) => <rect key={i} x={-19 + i % 7 * 5.7} y={-11 + Math.floor(i / 7) * 5.7}
                    width="4.3" height="4.3" fill={i < Math.floor(days) ? '#357151' : '#cdd9c7'} />)}
                <text y="32" textAnchor="middle" fontSize="10">Days elapsed</text>
            </> : <>
                <circle r="19" fill="#f3f5e8" stroke="#91a78c" />
                <circle r="16" fill="none" stroke="#417b57" strokeWidth="3" pathLength="1"
                    strokeDasharray={`${seconds / period} 1`} transform="rotate(-90)" />
                <path d="M0 2v-15" stroke="#345647" strokeWidth="2" transform={`rotate(${seconds / period * 360})`} />
                <circle r="2" /><text y="32" textAnchor="middle" fontSize="10">{unit}</text>
            </>}
        </g>}
    </svg>;
}

function IndividualTrees({ count }) {
    const fillId = useId();
    const remainder = count % 1;
    const turn = Math.PI / 5;
    const project = (x, y) => ({
        x: 210 + 2.45 * (x * Math.cos(turn) - y * Math.sin(turn)),
        y: 145 + 1.15 * (x * Math.sin(turn) + y * Math.cos(turn)),
    });
    const symbols = count;
    const trees = Array.from({ length: Math.ceil(symbols) }, (_, i) => {
        const cell = (i * 37 + 44) % 100;
        return {
            ...project(((cell % 10) - 4.5) * 11, (Math.floor(cell / 10) - 4.5) * 11),
            fraction: Math.min(1, symbols - i),
            id: i,
        };
    }).sort((a, b) => a.y - b.y);
    const corners = [
        [-58, -58],
        [58, -58],
        [58, 58],
        [-58, 58],
    ].map(([x, y]) => project(x, y));
    const outline = corners.map((p) => p.x + ',' + p.y).join(' ');
    return (
        <svg viewBox={count > 0 && count <= 1 ? "148 85 120 92" : "0 0 420 258"} role="img" aria-label={`Monthly CO₂ uptake of ${number(count)} urban ${count === 1 ? 'tree' : 'trees'}`}>
            <defs>
                <linearGradient id={fillId} x1="0" x2="0" y1="1" y2="0">
                    <stop offset={remainder} stopColor="#26734c" />
                    <stop offset={remainder} stopColor="#eef5e7" />
                </linearGradient>
            </defs>
            <polygon points={outline} fill="#97aca0" transform="translate(0 8)" />
            <polygon points={outline} fill="#d4dfca" />
            {trees.map(({ x, y, fraction, id }) => (
                <g key={id} transform={'translate(' + x + ' ' + y + ')'} className="pine">
                    <ellipse cx="4" cy="0" rx="8" ry="2.5" fill="#809885" opacity=".4" />
                    <path d="M-1 0v-8h2v8z" fill="#76695a" />
                    <path className="needles" d="M0 -26 -7 -12h3l-5 8Q0 0 9 -4l-5 -8h3z"
                        fill={fraction < 1 ? `url(#${fillId})` : '#26734c'}
                        stroke={fraction < 1 ? '#476b52' : 'none'} strokeWidth="1.25" />
                    {fraction === 1 && <path d="M0 -26v24l9 -2 -5 -8h3z" fill="#173f35" opacity=".18" />}
                </g>
            ))}
        </svg>
    );
}

const landscapeNames = { woodland: 'Woodland', forest: 'Forest from above', region: 'Regional forest map' };

function CarbonView({ count }) {
    const scale = forestScale(count);
    const { scene, hectares, km2, reference } = scale;
    const area = km2 < 1 ? number(hectares) + ' ha' : number(km2) + ' km²';
    const trees = number(count) + (count === 1 ? ' tree' : ' trees');
    const time = treeTime(count / 12);
    const ratio = reference ? km2 / reference.km2 : 0;
    let title = trees;
    let description = 'would absorb this much CO₂ in one average month.';
    if (scene === 'empty') {
        description = 'No estimated CO₂ from electricity in this period.';
    } else if (count < 1) {
        title = number(time.count) + ' ' + time.label;
        description = 'for one urban tree to absorb this CO₂.';
    } else if (reference) {
        title = ratio > 1 ? number(ratio) + ' × ' + reference.name : number(ratio * 100) + '% of ' + reference.name;
        description = trees + ' would absorb this CO₂ in one month. At the assumed spacing they would cover ' + area + '.';
    } else if (landscapeNames[scene]) {
        title = area + ' of woodland';
        description = trees + ' would absorb this CO₂ in one average month.';
    }
    return <div className="grove-scene" data-scene={scene}>
        <h2 id="grove-title">{title}</h2>
        <p className="grove-equivalent">{description}</p>
        {scene === 'tree' && <SingleTree months={count} />}
        {scene === 'grove' && <IndividualTrees count={count} />}
        {landscapeNames[scene] && <figure className="forest-figure">
            <ForestLandscape trees={count} scale={scale} />
            <figcaption>{landscapeNames[scene]} · {number(treesPerHectare)} trees per hectare</figcaption>
        </figure>}
        {reference && <figure className="forest-figure">
            <AreaComparison km2={km2} reference={reference} continental={scene === 'continent'} />
            <figcaption>Both shapes use the same scale · {number(treesPerHectare)} trees per hectare</figcaption>
        </figure>}
    </div>;
}

export default function ImpactGrove({ totals, days }) {
    // EPA U.S. delivered-electricity benchmark and annual urban-tree CO₂ uptake.
    const tokens = totals.input + totals.output;
    const carbonKg = totals.co2_kg;
    const treeYears = carbonKg / 60;
    const count = treeYears * 12;
    const time = treeTime(treeYears);
    return (
        <section className={treeYears < 0.01 && totals?.water > 0 ? "grove everyday-first" : "grove"} aria-labelledby="grove-title">
            <CarbonView count={count} />
            <div className="grove-controls">
                <h2>{days} days of AI use</h2>
                <p><span title={fullNumber(tokens)}>{number(tokens)}</span> {tokens === 1 ? 'token' : 'tokens'} across {number(totals.prompts)} shared web and chat {totals.prompts === 1 ? 'report' : 'reports'}.</p>
                <dl>
                    <dt>Estimated electricity</dt>
                    <dd>{energy(totals.energy)}</dd>
                    <dt>Google searches at the same energy</dt>
                    <dd>≈ {number(totals.searches_2009)}</dd>
                    <dt>Estimated CO₂ from that electricity</dt>
                    <dd>{carbon(carbonKg)} CO₂</dd>
                </dl>
                <p>Search comparison uses <a href={sources.search}>Google’s 2009 estimate of 0.3 Wh per search</a>.</p>
                <details>
                    <summary>How the grove is calculated</summary>
                    <p>
                        Estimated time for one tree at the average rate is {number(time.count)} {time.label}.
                        We estimate emissions using the 2022 US grid benchmark of 0.394 kg CO₂ per delivered kWh. We divide the annual benchmark of
                        60 kg CO₂ per urban tree by 12 to get 5 kg per average month. Actual uptake varies by season and location.{' '}
                        <a href="https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references">
                            EPA conversion factors
                        </a>
                    </p>
                    <p>For area comparisons we space the trees 5 m apart in a square grid, giving {treesPerHectare} trees per hectare. This illustrative density is independent of the carbon estimate.
                        {' '}<a href="https://www.naturalearthdata.com/downloads/50m-cultural-vectors/">Map outlines from Natural Earth</a>.
                    </p>
                </details>
            </div>
            <ImpactComparisons totals={totals} />
        </section>
    );
}
