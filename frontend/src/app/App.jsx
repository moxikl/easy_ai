import { useEffect } from 'react';
import Community from '../features/impact/Community.jsx';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import EcoAnalyzer from '../features/analyzer/EcoAnalyzer.jsx';
import EcoResult from '../features/analyzer/EcoResult.jsx';
import Metrics from '../pages/Metrics.jsx';
import About from '../pages/About.jsx';
import SiteHeader from './SiteHeader.jsx';
import { euFundingDisclaimer } from '../shared/euFunding.js';
import './App.css';

function LegacyReviewRedirect() {
    const { state } = useLocation();
    return <Navigate to="/" state={state} replace />;
}

const pageTitles = {
    '/': 'Prompt analyzer', '/results': 'Your report', '/community': 'Community impact',
    '/metrics': 'Metrics', '/about': 'About',
};

function PageNavigation() {
    const { pathname, hash } = useLocation();
    useEffect(() => {
        document.title = (pageTitles[pathname] || 'Prompt analyzer') + ' · EasyAI';
        if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
        else window.scrollTo(0, 0);
    }, [pathname, hash]);
    return null;
}

export default function App() {
    return (
        <BrowserRouter>
            <PageNavigation />
            <SiteHeader />
            <Routes>
                <Route path="/" element={<EcoAnalyzer />} />
                <Route path="/review" element={<LegacyReviewRedirect />} />
                <Route path="/results" element={<EcoResult />} />
                <Route path="/community" element={<Community />} />
                <Route path="/metrics" element={<Metrics />} />
                <Route path="/about" element={<About />} />
                <Route path="/easyai-presentation.html" element={<Navigate to="/about" replace />} />
            </Routes>
            <footer className="site-footer">
                <div className="wrap footer-inner">
                    <picture className="footer-emblem">
                        <source media="screen" srcSet="/eu-cofunded-en-dark.png" />
                        <img src="/eu-cofunded-en.png" width="164" alt="Co-funded by the European Union" />
                    </picture>
                    <p className="footer-disclaimer">{euFundingDisclaimer}</p>
                    <div className="footer-project"><img src="/pixel/globe.png" width="28" height="28" alt="" />
                        <span>Education on Artificial Intelligence for Sustainability</span></div>
                    <nav className="footer-links" aria-label="Footer">
                        <a href="/impressum.html" lang="de">Impressum</a>
                        <a href="/privacy.html">Privacy policy / Datenschutz</a>
                        <a href="/disclaimer.html">Terms of use and estimates</a>
                        <Link to="/about#extension">Browser extension</Link>
                    </nav>
                </div>
            </footer>
        </BrowserRouter>
    );
}
