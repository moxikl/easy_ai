export default function JevFindings({ findings }) {
    return (
        <dl className="finding-list">{findings.map(({ title, finding, earned, possible, criterion, choice }) => (
            <div className={criterion === 'fit' && choice === 'unclear' ? 'jev-finding fit-unclear' : 'jev-finding'} key={title}>
                <dt>{title}{Number.isFinite(earned) && <span className="finding-points quantity">{earned}/{possible}</span>}</dt>
                <dd>{finding}</dd>
            </div>
        ))}</dl>
    );
}
