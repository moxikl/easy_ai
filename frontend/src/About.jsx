import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

export default function About() {
    const { hash } = useLocation();
    useEffect(() => {
        if (hash === '#extension') document.getElementById('extension')?.scrollIntoView();
    }, [hash]);
    return (
        <main className="wrap reading">
            <header className="page-intro">
                <h1>About EasyAI.</h1>
                <p>
                    EasyAI is an Erasmus project in Italy exploring how the words we give an AI affect its
                    response and the resources it may consume.
                </p>
            </header>
            <div className="about-grid">
                <section>
                    <h2>How a draft becomes a report</h2>
                    <p>
                        The quality model reads the structure of your prompt. A second estimator counts input
                        tokens, identifies the task and estimates the length of the reply.
                    </p>
                    <p>
                        The report pairs suggestions you can act on with estimates for energy, water and
                        electricity cost.
                    </p>
                    <Link className="text-link" to="/metrics">
                        Explore the metrics
                    </Link>
                </section>
                <section className="extension-info" id="extension">
                    <h2>EasyAI in your browser</h2>
                    <p>
                        Check drafts directly in ChatGPT, Claude and Gemini. Enable each site from the toolbar
                        to send drafts to EasyAI after you pause typing.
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
            </div>
        </main>
    );
}
