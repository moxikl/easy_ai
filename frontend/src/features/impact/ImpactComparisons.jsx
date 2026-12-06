import Sprite from '../../components/Sprite.jsx';
import { comparison, energy, fullNumber, number, water } from '../../shared/impactScale.js';

// Profile illustrations share a baseline and duotone ink within each resource family.
const profiles = {
    tub: (
        <>
            <path className="detail" d="M48 54V28q0-12 10-12t10 10m-5 1h10M63 77l-4 9m77-9 4 9" />
            <path d="M38 52h128l-12 19q-6 8-16 8H67q-14 0-19-11Z" />
            <rect className="liquid" x="35" y="46" width="134" height="9" rx="4" />
            <path className="detail" d="M62 65h62" />
        </>
    ),
    pool: (
        <>
            <path d="m24 56 96-36 61 24-96 39Z" />
            <path className="liquid" d="m36 56 84-30 47 18-83 32Z" />
            <path
                className="detail"
                d="m56 62 81-30m-64 37 81-30m-49-2V18q0-7 6-7t6 7m-1 14V15q0-7 6-7t6 7m-23 12 11-4"
            />
        </>
    ),
    reservoir: (
        <>
            <path className="distant" d="m9 62 31-31 16 13 30-30 34 33 21-20 54 38Z" />
            <path className="liquid" d="M9 65q17-13 44-10t46-5q21-8 43 2l46 14-32 17H48Z" />
            <path d="m83 83 63-24 14 3-56 30Zm63-24 14 3 19 13-22 8Z" />
            <path className="detail" d="m104 83 40-15m-104-5h22m5 7h16m27-16h14" />
        </>
    ),
    phone: (
        <>
            <rect x="79" y="8" width="46" height="80" rx="8" />
            <rect className="liquid" x="84" y="15" width="36" height="62" rx="4" />
            <path className="highlight" d="m107 26-15 24h11l-5 15 16-24h-11Z" />
            <path className="detail" d="M99 82h7" />
        </>
    ),
    car: (
        <>
            <path d="M25 67v-9q1-9 18-13l18-17q5-4 13-4h30q8 0 15 8l13 15 17 5q6 2 6 9v8H25Z" />
            <path className="liquid" d="m54 45 14-13h16v13zm37-13h12q6 0 11 7l5 6H91Z" />
            <circle cx="50" cy="68" r="10" />
            <circle cx="131" cy="68" r="10" />
            <path className="detail" d="M42 79h112m2-18q11 0 11-14V32" />
            <rect x="160" y="15" width="20" height="28" rx="4" />
            <path className="detail" d="M165 14V7m10 7V7" />
        </>
    ),
    turbine: (
        <>
            <path className="distant" d="M6 80q38-27 79-6t112-2v12H6Z" />
            <g>
                <path d="m88 40-2 42h6l-2-42m-2-2-6-32 6 9 3 21 29 18-11-2-20-10-25 16 6-9Z" />
                <circle cx="89" cy="38" r="3" />
                <path d="m148 47-2 29h5l-1-29m-2-2-4-23 5 7 2 15 19 13-9-3-12-7-18 10 5-6Z" />
            </g>
        </>
    ),
};

function ResourceIllustration({ id, count }) {
    if (id === 'spoon') {
        // The blue water occupies eight pixel rows, ending at row 26 of the 30-row sprite.
        const waterRows = Math.round(Math.min(count, 1) * 8);
        const waterline = (27 - waterRows) / 30;
        return (
            <span className="resource-spoon" style={{ '--waterline': waterline * 100 + '%' }} aria-hidden="true">
                <Sprite name="spoon" />
                <Sprite name="spoon-water" className="spoon-fill" />
            </span>
        );
    }
    if (id === 'glass' || id === 'station') {
        return <Sprite className="resource-sprite" name={id === 'glass' ? 'water-full' : 'plant'} />;
    }
    if (id === 'lamp') {
        return <img className="resource-bulb" src="/pixel/led-bulb.svg" alt="" />;
    }
    return <svg viewBox="0 0 205 96" aria-hidden="true" shapeRendering="crispEdges">{profiles[id]}</svg>;
}

function ResourceCard({ kind, value, title, physical }) {
    const { id, count, label, basis, limit, words } = comparison(value, kind);
    const compact = id === 'spoon' || id === 'lamp';
    return (
        <article className={'resource-card resource-' + kind}>
            <header>
                <h2>{title}</h2>
                <span className="quantity" title={fullNumber(value) + (kind === 'water' ? ' L' : ' Wh')}>{physical}</span>
            </header>
            <div className={compact ? 'resource-figure resource-figure-compact' : 'resource-figure'}>
                <p className="quantity">
                    <strong>{number(count)}</strong>
                    <span className="resource-unit">{label}</span>
                </p>
                <ResourceIllustration id={id} count={count} />
            </div>
            <div className="resource-ruler" aria-hidden="true">
                <i style={{ width: (limit ? (100 * count) / limit : 0) + '%' }} />
            </div>
            <div className="ruler-labels quantity" aria-hidden="true">
                <span>0</span>
                <span>{number(limit)} {words[limit === 1 ? 0 : 1]}</span>
            </div>
            <p className="resource-basis">{basis}</p>
        </article>
    );
}

export default function ImpactComparisons({ totals }) {
    if (!totals) return null;
    return (
        <div className="impact-comparisons">
            <ResourceCard
                kind="water"
                title="Estimated cooling water"
                value={totals.water}
                physical={water(totals.water)}
            />
            <ResourceCard
                kind="energy"
                title="Estimated electricity"
                value={totals.energy}
                physical={energy(totals.energy)}
            />
        </div>
    );
}
