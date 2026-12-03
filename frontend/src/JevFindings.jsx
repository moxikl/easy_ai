export default function JevFindings({ findings }) {
    return (
        <dl className="finding-list">{findings.map(({ title, finding, earned, possible }) => (
            <div className="jev-finding" key={title}>
                <dt>{title}{Number.isFinite(earned) && <span className="finding-points">{earned}/{possible}</span>}</dt>
                <dd>{finding}</dd>
            </div>
        ))}</dl>
    );
}
