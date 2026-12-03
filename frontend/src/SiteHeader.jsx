import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { checkHealth } from './api';

export default function SiteHeader() {
    const { pathname } = useLocation();
    const analyzer = pathname === '/' || pathname === '/results';
    const [status, setStatus] = useState('connecting');
    useEffect(() => {
        let active = true;
        async function poll() {
            const result = await checkHealth();
            if (active) setStatus(result);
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
                    <Link to="/" className={analyzer ? 'active' : undefined} aria-current={analyzer ? (pathname === '/' ? 'page' : 'location') : undefined}>
                        Analyzer
                    </Link>
                    <NavLink to="/community">Impact</NavLink>
                    <NavLink to="/metrics">Metrics</NavLink>
                    <NavLink to="/about">About</NavLink>
                </nav>
                <span className="service">
                    <i data-online={status === 'connecting' ? undefined : status === 'online'} />
                    {{ connecting: 'Connecting', online: 'Analyzer online', offline: 'Analyzer offline',
                        incompatible: 'API update required' }[status]}
                </span>
            </div>
        </header>
    );
}
