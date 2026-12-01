import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { checkHealth } from './api';

export default function SiteHeader() {
    const [online, setOnline] = useState(null);
    useEffect(() => {
        let active = true;
        async function poll() {
            const ok = await checkHealth();
            if (active) setOnline(ok);
        }
        poll();
        const timer = setInterval(poll, 60000);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, []);
    return (
        <header className="mast">
            <div className="wrap mast-inner">
                <NavLink className="brand" to="/" aria-label="EasyAI home">
                    <img src="/easyai.svg" alt="" />
                    EasyAI
                </NavLink>
                <nav aria-label="Main navigation">
                    <NavLink end to="/">
                        Analyzer
                    </NavLink>
                    <NavLink to="/community">Community</NavLink>
                    <NavLink to="/metrics">Metrics</NavLink>
                    <NavLink to="/about">About</NavLink>
                </nav>
                <span className="service">
                    <i data-online={online} />
                    {online === null ? 'Connecting' : online ? 'Analyzer online' : 'Analyzer offline'}
                </span>
            </div>
        </header>
    );
}
