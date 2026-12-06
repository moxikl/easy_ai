import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import PixelIcon from '../components/PixelIcon.jsx';
import { checkHealth } from './api.js';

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
                    <img src="/pixel/globe.png" alt="" />
                    EasyAI
                </NavLink>
                <nav aria-label="Main navigation">
                    <Link to="/" className={analyzer ? 'active' : undefined} aria-current={analyzer ? (pathname === '/' ? 'page' : 'location') : undefined}>
                        <PixelIcon name="terminal" /> Analyzer
                    </Link>
                    <NavLink to="/community"><PixelIcon name="impact" /> Impact</NavLink>
                    <NavLink to="/metrics"><PixelIcon name="metrics" /> Metrics</NavLink>
                    <NavLink to="/about"><PixelIcon name="about" /> About</NavLink>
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
