<div align="center">
  <img src="frontend/public/pixel/globe.png" width="72" alt="">
  <h1>EasyAI Prompt Analyzer</h1>
  <p>Review AI prompts and explore the resources behind a reply.</p>
  <p><a href="https://easyai-prompt-analyzer.vercel.app/">Public demo</a> · <a href="#quickstart">Quickstart</a> · <a href="#browser-extensions">Browser extensions</a> · <a href="#documentation">Documentation</a></p>
  <a href="https://github.com/moxikl/easy_ai/actions/workflows/ci.yml"><img src="https://github.com/moxikl/easy_ai/actions/workflows/ci.yml/badge.svg" alt="GitHub Actions CI"></a>
</div>

![EasyAI Prompt Analyzer with the prompt editor, example prompts, and resource links](docs/images/analyzer.webp)

EasyAI combines prompt feedback with estimates of electricity, cooling water, CO₂ from electricity, and electricity cost. It includes a web analyzer, Chrome and Firefox extensions, and a public dashboard for opt-in usage totals.

- **Review a prompt or conversation.** Connect a personal [TypeSafe Jev key](https://console.typesafe.ai/keys) for a readiness score and feedback on the goal, inputs, and expected result.
- **Explore resource estimates.** See how input and reply tokens affect the estimate. The Impact demo and Metrics page are available without a key.
- **Use it alongside AI chat.** Review prompts on ChatGPT, Claude, and Gemini. Once a reply finishes, the extension can replace the predicted length with a local token count.
- **Share usage by choice.** The community dashboard accepts numeric receipts from the analyzer, browser extensions, and supported coding-agent exports.

## Quickstart

Install Python **3.12** and Node.js **22.12 or newer**. From the repository root, start the API:

```sh
python3.12 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m uvicorn server:app --app-dir backend --host 127.0.0.1 --port 8000
```

In a second terminal, start the website and build the local extension downloads:

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open [the analyzer](http://127.0.0.1:4826) or [the API reference](http://127.0.0.1:8000/docs). The API uses SQLite locally. The first resource analysis downloads tokenizer data. See the [development guide](CONTRIBUTING.md) for environment overrides and checks.

## Browser extensions

Run the quickstart to build both extensions, then load one:

| Browser | Installation |
| --- | --- |
| Chrome | Open `chrome://extensions`, enable **Developer mode**, and use **Load unpacked** with `frontend/extension-dist/chrome`. |
| Firefox 140+ | Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `frontend/extension-dist/firefox/manifest.json`. Firefox removes the add-on on restart. |

The **easyai-downloads** artifact from a successful GitHub Actions run contains both browser ZIPs configured for the local API in the quickstart. For a shared installation, use the ZIPs served by your [Docker deployment](docs/deployment.md#docker-compose).

Open the toolbar popup, connect Jev, and enable the supported chat sites you use. Refresh any open chat after changing site access. The website's **About** page links to the ZIPs for both browsers and to the coding-agent helper.

## Documentation

| Guide | What it covers |
| --- | --- |
| [Contributing](CONTRIBUTING.md) | Local configuration, tests, and Git workflow |
| [Architecture](docs/architecture.md) | Application layout, API routes, and data flow |
| [Deployment](docs/deployment.md) | Docker Compose, Vercel, extension builds, and release checks |
| [Electricity model](docs/methodology/electricity.md) | Token estimates and the historical Google Search comparison |
| [Water, carbon, and cost](docs/methodology/water-carbon-and-cost.md) | Reference factors, assumptions, and an example |
| [School deployment notices](docs/school-deployment.md) | Privacy, retention, and publication details for the school deployment |
| [Third-party notices](frontend/public/third-party-notices.txt) | Attributions and licenses for bundled components |

## Funding

<img src="frontend/public/eu-cofunded-en.png" width="224" alt="Co-funded by the European Union">

Funded by the European Union. Views and opinions expressed are however those of the author(s) only and do not necessarily reflect those of the European Union or the European Education and Culture Executive Agency (EACEA). Neither the European Union nor EACEA can be held responsible for them.
