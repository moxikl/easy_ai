// Animated sprites have a matching still frame for readers who prefer reduced motion.
export default function Sprite({ name, animated = false, className = '' }) {
    return <picture className={'sprite ' + className}>
        {animated && <source media="(prefers-reduced-motion: no-preference)" srcSet={'/pixel/' + name + '.webp'} />}
        <img src={'/pixel/' + name + '.png'} alt="" />
    </picture>;
}
