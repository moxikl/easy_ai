import { useId } from 'react';
import { number } from './impactScale';
import outlines from './assets/grove-outlines.json';

const green = '#235741';

function ScaleBar({ width, label }) {
    return (
        <g transform="translate(18 180)" fill="#294b42">
            <path d={`M0 -5v5h${width}v-5`} fill="none" stroke="currentColor" strokeWidth="1.5" />
            <text y="-9" fontSize="11">
                {label}
            </text>
        </g>
    );
}

function Woodland({ trees }) {
    const pine = useId();
    // Logarithmic density makes the canopy visibly develop across the woodland tier.
    const density = Math.log10(trees / 100) / 2;
    const crowns = Math.round(12 + density * 70);
    return (
        <svg viewBox="0 0 400 190" role="img" aria-label="Woodland in profile, with trees along a hillside">
            <defs>
                <g id={pine}>
                    <path d="M0-28-7-15h3l-6 10h8v5h4v-5h8l-6-10h3Z" />
                    <path d="M0-28v23h10l-6-10h3Z" fill="#204234" opacity=".42" />
                </g>
            </defs>
            <circle cx="301" cy="47" r="22" fill="#e2c986" />
            <path d="M0 102Q60 43 122 73t115-6q86-46 163 6v81H0Z" fill="#bfceb8" />
            <path d="M0 117q70-49 140-26t131-13q67-26 129 1v81H0Z" fill="#93b399" />
            <path d="M0 136q90 15 189-11t211-10v57H0Z" fill="#688e70" />
            {Array.from({ length: crowns }, (_, i) => {
                const x = 26 + ((i * 137) % 350);
                const y = 114 + (i / crowns) * 47 - 8 * Math.sin(x / 47);
                return (
                    <use
                        key={i}
                        href={'#' + pine}
                        transform={`translate(${x} ${y}) scale(${0.65 + (i / crowns) * 0.75})`}
                        fill={i % 3 ? '#41775a' : green}
                    />
                );
            })}
            <path d="M0 170q97-17 185-3t215-9v24H0Z" fill="#d0ddc4" />
        </svg>
    );
}

const forestEdge =
    'M-61-32Q-50-56-26-52Q-4-72 15-54Q39-59 46-39Q76-31 63-8Q74 12 55 27Q53 51 24 48Q6 67-19 52Q-44 61-52 36Q-79 29-65 3Q-81-13-61-32Z';

// A smooth canopy boundary normalized to one square unit of area.
const perimeter = Array.from({ length: 64 }, (_, i) => {
    const angle = (2 * Math.PI * i) / 64;
    const r = 1 + 0.14 * Math.sin(3 * angle) + 0.09 * Math.cos(5 * angle) + 0.045 * Math.sin(9 * angle);
    return [1.32 * r * Math.cos(angle), 0.82 * r * Math.sin(angle)];
});
const canopyArea =
    Math.abs(
        perimeter.reduce((sum, [x, y], i) => {
            const [nextX, nextY] = perimeter[(i + 1) % perimeter.length];
            return sum + x * nextY - y * nextX;
        }, 0),
    ) / 2;
const canopyPoints = perimeter
    .map(([x, y]) => [x, y].map((v) => (v / Math.sqrt(canopyArea)).toFixed(4)).join(','))
    .join(' ');
const forestStands = [{ x: 208, y: 89, share: 1, angle: -14 }];
const regionalStands = [
    { x: 225, y: 61, share: 0.52, angle: -22 },
    { x: 112, y: 117, share: 0.3, angle: 28 },
    { x: 300, y: 140, share: 0.18, angle: -8 },
];

function Terrain({ km2, regional }) {
    const texture = useId();
    const clip = useId();
    // Forest stands and ruler share the same ground scale.
    const barKm = regional ? 2 : km2 >= 1 ? 0.5 : 0.1;
    const viewKm = regional ? 14 : km2 >= 1 ? 5 : 1.65;
    const pixelsPerKm = 190 / viewKm;
    const stands = regional ? regionalStands : forestStands;
    return (
        <svg
            viewBox="0 0 400 190"
            role="img"
            aria-label={`Illustrative ${regional ? 'regional' : 'forest'} map with a forest area of ${number(km2)} square kilometres`}
        >
            <defs>
                <pattern
                    id={texture}
                    width={regional ? 8 : 13}
                    height={regional ? 8 : 13}
                    patternUnits="userSpaceOnUse"
                >
                    <path
                        d={regional ? 'm0 8 8-8' : 'm2 8 2-4 2 4m3 4 1.5-3 1.5 3'}
                        fill="none"
                        stroke="#a3c48e"
                        strokeWidth="1"
                    />
                </pattern>
                <clipPath id={clip}>
                    <rect width="400" height="190" rx="8" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clip})`}>
                <rect width="400" height="190" fill={regional ? '#e7e8d4' : '#e3ead5'} />
                {Array.from({ length: 10 }, (_, i) => (
                    <path
                        key={i}
                        d={forestEdge}
                        transform={`translate(${regional ? 357 : 62} 47) rotate(-23) scale(${0.32 + i * 0.22} ${0.4 + i * 0.2})`}
                        vectorEffect="non-scaling-stroke"
                        fill="none"
                        stroke="#b6c4a6"
                        strokeWidth=".8"
                    />
                ))}
                {regional ? (
                    <>
                        <path
                            d="M12-10q65 46 63 77t47 53q40 27 32 80"
                            fill="none"
                            stroke="#9cc5c4"
                            strokeWidth="7"
                        />
                        <path
                            d="M14 37 86 55l85 1 98 57 150 20M79 207l49-87 43-64 4-70"
                            stroke="#fcf8df"
                            strokeWidth="7"
                            fill="none"
                        />
                        <path
                            d="M14 37 86 55l85 1 98 57 150 20M79 207l49-87 43-64 4-70"
                            stroke="#b59271"
                            strokeWidth="1.4"
                            fill="none"
                        />
                        {[
                            [74, 53],
                            [144, 76],
                            [129, 124],
                            [303, 121],
                        ].map(([x, y]) => (
                            <g key={x} transform={`translate(${x} ${y}) rotate(19)`} fill="#bcaa90">
                                <rect x="-7" y="-8" width="12" height="5" />
                                <rect x="7" y="-6" width="6" height="10" />
                                <rect x="-6" y="0" width="9" height="5" />
                            </g>
                        ))}
                    </>
                ) : (
                    <>
                        <path
                            d="M324-10q-54 42-7 64t-7 45q-43 21-4 49t-6 58"
                            stroke="#a3cacc"
                            strokeWidth="9"
                            fill="none"
                        />
                        <path
                            d="M-10 146q78-67 130-37t81 37q41-3 91 45"
                            stroke="#aa8f68"
                            strokeDasharray="4 4"
                            strokeWidth="2"
                            fill="none"
                        />
                    </>
                )}
                {stands.map(({ x, y, share, angle }) => {
                    const factor = Math.sqrt(km2 * share) * pixelsPerKm;
                    const transform = `translate(${x} ${y}) rotate(${angle}) scale(${factor})`;
                    return (
                        <g key={x}>
                            <polygon
                                points={canopyPoints}
                                transform={transform}
                                fill={green}
                                stroke="#204c38"
                                vectorEffect="non-scaling-stroke"
                            />
                            <clipPath id={clip + x}>
                                <polygon points={canopyPoints} transform={transform} />
                            </clipPath>
                            <rect
                                width="400"
                                height="190"
                                clipPath={`url(#${clip + x})`}
                                fill={`url(#${texture})`}
                            />
                        </g>
                    );
                })}
                <ScaleBar width={barKm * pixelsPerKm} label={barKm < 1 ? barKm * 1000 + ' m' : barKm + ' km'} />
            </g>
        </svg>
    );
}

export function ForestLandscape({ trees, scale }) {
    if (scale.scene === 'woodland') return <Woodland trees={trees} />;
    return <Terrain km2={scale.km2} regional={scale.scene === 'region'} />;
}

export function AreaComparison({ km2, reference, continental }) {
    const pattern = useId();
    const grid = useId();
    const { path, drawingArea } = outlines[reference.name];
    const radius = Math.sqrt(((km2 / reference.km2) * drawingArea) / Math.PI);
    // Keep both shapes on the same scale even beyond one continent.
    const scale = Math.min(1, 70 / radius);
    const barKm = 10 ** Math.floor(Math.log10((Math.sqrt(reference.km2 / drawingArea) * 60) / scale));
    const barWidth = barKm * Math.sqrt(drawingArea / reference.km2) * scale;
    return (
        <svg
            viewBox="0 0 400 211"
            role="img"
            aria-label={`Forest area and ${reference.name} drawn at the same scale`}
        >
            <defs>
                <pattern id={pattern} width="6" height="6" patternUnits="userSpaceOnUse">
                    <path d="m-1 1 2-2m-1 7 6-6m-1 7 2-2" stroke="#76a17b" strokeWidth="1" />
                </pattern>
                <pattern id={grid} width="25" height="25" patternUnits="userSpaceOnUse">
                    <path
                        d="M25 0H0V25"
                        fill="none"
                        stroke={continental ? '#b1c6c1' : '#c6d3bf'}
                        strokeWidth="1"
                    />
                </pattern>
            </defs>
            <rect width="400" height="211" rx="8" fill={continental ? '#dcebea' : '#edf1e5'} />
            <rect width="400" height="211" rx="8" fill={`url(#${grid})`} />
            <circle cx="101" cy="86" r={radius * scale} fill={green} />
            <circle cx="101" cy="86" r={radius * scale} fill={`url(#${pattern})`} />
            <path
                transform={`translate(291 86) scale(${scale})`}
                d={path}
                fill={continental ? '#c1d9c0' : '#c5d5ae'}
                stroke="#53725e"
                vectorEffect="non-scaling-stroke"
                strokeWidth="1.5"
            />
            <g textAnchor="middle" fill="#284c3b" fontSize="14" fontWeight="650">
                <text x="101" y="177">
                    Forest area
                </text>
                <text x="291" y="177">
                    {reference.name}
                </text>
            </g>
            <g transform="translate(0 26)">
                <ScaleBar width={barWidth} label={number(barKm) + ' km'} />
            </g>
        </svg>
    );
}
