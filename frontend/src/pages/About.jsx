import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { communityApiUrl } from '../app/api.js';
import PageBanner from '../components/PageBanner.jsx';

export default function About() {
    const { hash } = useLocation();
    useEffect(() => {
        if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    }, [hash]);
    return (
        <main className="wrap reading about-page">
            <PageBanner title="About EasyAI." art="globe" description={<>
                    Students and educators from Germany, Italy, Spain and Türkiye worked together in Bergamo
                    on EASY_AI, Education on Artificial Intelligence for Sustainability. This tool lets you
                    revise a real task and explore its resource estimates.{' '}
                    <a href="https://www.gso-koeln.de/2026/03/05/kick-off-success-for-our-erasmus-ka-2-project-easy_ai-on-ai-sustainability-%F0%9F%8C%8D/">Read the partner school’s report.</a>
                </>}>
                <nav className="about-links" aria-label="On this page">
                    <a href="#extension">Browser extension ↓</a>
                    <a href="#agents">Coding agent skill ↓</a>
                </nav>
            </PageBanner>
            <div className="about-grid">
                <section>
                    <h2>How a draft becomes a report</h2>
                    <p>
                        Jev evaluates the goal, necessary context and expected result. A second estimator counts input
                        tokens, identifies the task and estimates the length of the reply.
                    </p>
                    <p>
                        The report pairs suggestions you can act on with estimates for energy, water and
                        electricity cost.
                    </p>
                    <Link className="secondary" to="/metrics">
                        Explore the metrics
                    </Link>
                </section>
                <section className="extension-info" id="extension">
                    <h2>EasyAI in your browser</h2>
                    <p>
                        Choose <strong>Set up Jev</strong> in the EasyAI toolbar to connect your personal TypeSafe key.
                        Then enable ChatGPT, Claude or Gemini to review drafts and score sent messages.
                    </p>
                    <details>
                        <summary>Install the development extension</summary>
                        <p>Download and unzip the package for your browser.</p>
                        <p>
                            <strong>Chrome</strong> · Open Manage Extensions, enable Developer mode and choose
                            Load unpacked. Select the extracted folder.
                        </p>
                        <p>
                            <strong>Firefox</strong> · Open <code>about:debugging</code>, choose This Firefox,
                            then Load Temporary Add-on and select the extracted manifest. A temporary install
                            lasts until Firefox restarts.
                        </p>
                    </details>
                    <div className="actions">
                        <a className="primary" href="/downloads/easyai-chrome.zip" download>
                            Chrome ZIP
                        </a>
                        <a className="secondary" href="/downloads/easyai-firefox.zip" download>
                            Firefox ZIP
                        </a>
                    </div>
                </section>
                <section id="agents" className="agent-install">
                    <h2>Bring your coding agent</h2>
                    <p>See how many tokens went into one task. The EasyAI skill reads a local export and
                        estimates electricity, cooling water, CO₂ and electricity cost. Compare that energy with Google’s 2009 search benchmark. Sharing the counts with Community Impact is optional.</p>
                    <a className="primary" href="/downloads/easyai-impact.zip" download>Download the agent skill</a>
                    <details>
                        <summary>Install and use the skill</summary>
                        <ol>
                            <li>Unzip the download. Put the <code>easyai-impact</code> folder inside
                                {' '}<code>~/.agents/skills/</code> for Codex or OpenCode v2, or
                                {' '}<code>~/.claude/skills/</code> for Claude Code. Start a new agent session.</li>
                            <li>Choose an export from one task. Use a fresh <code>codex exec --json</code> run,
                                a <code>claude -p --output-format json</code> result, or
                                {' '}<code>opencode session export SESSION_ID --sanitize</code>. Save its output to a local file.</li>
                            <li>Ask your agent “Use easyai-impact to show token usage for this file” and give it the path. Python 3.8+ is required.</li>
                        </ol>
                        <p>To contribute, ask it to share that report with <code>{communityApiUrl()}</code>.
                            Only the agent name, reporting day, input and output counts, and a deduplication ID are sent.</p>
                    </details>
                </section>
            </div>
        </main>
    );
}
