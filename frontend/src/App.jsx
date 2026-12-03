import { useEffect } from 'react';
import Community from './Community';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import EcoAnalyzer from './EcoAnalyzer';
import EcoResult from './EcoResult';
import Metrics from './Metrics';
import About from './About';
import SiteHeader from './SiteHeader';
import { euFundingDisclaimer } from './euFunding';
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
        if (!hash) window.scrollTo(0, 0);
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
            </Routes>
            <footer className="wrap">
                <div className="foot">
                    <div className="footer-project"><img src="/easyai.svg" width="30" height="30" alt="" />
                        <span>Education on Artificial Intelligence<br />for Sustainability</span></div>
                    <a href="/impressum.html" lang="de">Impressum</a>
                    <a href="/privacy.html">Privacy policy / Datenschutz</a>
                    <a href="/disclaimer.html">Terms of use and estimates</a>
                    <Link to="/about#extension">Browser extension</Link>
                </div>
                <div className="eu-funding">
                    <img src="/eu-cofunded-en.png" width="224" alt="Co-funded by the European Union" />
                    <p>{euFundingDisclaimer}</p>
                </div>
            </footer>
        </BrowserRouter>
    );
}
