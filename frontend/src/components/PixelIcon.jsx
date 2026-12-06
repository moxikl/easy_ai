const shapes = {
    terminal: 'M1 2h14v12H1z M3 4v8h10V4z M4 5h2v1h1v2H6v1H4V8h1V6H4z M8 9h3v1H8z',
    impact: 'M1 13h14v2H1z M2 9h2v3H2z M7 6h2v6H7z M12 2h2v10h-2z',
    metrics: 'M1 3h6v1h2V3h6v10H9v1H7v-1H1z M3 5v6h4V6H6V5z M10 5v1H9v5h4V5z',
    about: 'M4 1h8v1h2v2h1v8h-1v2h-2v1H4v-1H2v-2H1V4h1V2h2z M4 3v1H3v8h1v1h8v-1h1V4h-1V3z M7 4h2v2H7z M7 8h2v4H7z',
    examples: 'M2 3h5l1 2h6v2H4v5h9V8h2v6H1V3z',
    energy: 'M8 1h5L9 6h4L5 15l2-7H3z',
    water: 'M7 1h2v3h2v3h2v3h1v2h-1v2h-2v1H5v-1H3v-2H2v-2h1V7h2V4h2z M5 10v2h2v1h2v-2H7v-1z',
    leaf: 'M12 2h3v5h-1v3h-2v2H9v1H6v2H3v-2h1v-2H3V7h2V5h2V4h4V3h1z M6 10v2h1v-2h2V8h2V6H9v2H7v2z',
    arrow: 'M8 2h2v2h2v2h2v1h1v2h-1v1h-2v2h-2v2H8v-2h2v-2h2V9H1V7h11V6h-2V4H8z',
};
export default function PixelIcon({ name, size = 16 }) {
    return <svg className="pixel-icon" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false" shapeRendering="crispEdges">
        <path d={shapes[name]} fill="currentColor" fillRule="evenodd" />
    </svg>;
}
