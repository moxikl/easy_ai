import Community from './Community';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import EcoAnalyzer from './EcoAnalyzer';
import EcoResult from './EcoResult';
import Metrics from './Metrics';
import About from './About';
import SiteHeader from './SiteHeader';
import './App.css';

export default function App() {
    return (
        <BrowserRouter>
            <SiteHeader />
            <Routes>
                <Route path="/" element={<EcoAnalyzer />} />
                <Route path="/results" element={<EcoResult />} />
                <Route path="/community" element={<Community />} />
                <Route path="/metrics" element={<Metrics />} />
                <Route path="/about" element={<About />} />
            </Routes>
            <footer className="wrap foot">
                <span>EasyAI · An Erasmus project in Italy</span>
                <Link to="/about#extension">Browser extension</Link>
            </footer>
        </BrowserRouter>
    );
}
