import Sprite from './Sprite.jsx';

export default function PageBanner({ title, art, description, children }) {
    return (
        <header className="page-banner">
            <div className="banner-copy">
                <h1>{title}</h1>
                <p>{description}</p>
                {children}
            </div>
            <Sprite className="banner-art" name={art} />
        </header>
    );
}
