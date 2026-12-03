<h1 align="center">EasyAI Prompt Analyzer 🧠💡</h1>

<p>Welcome to the <strong>EasyAI Prompt Analyzer</strong> repository! This project is designed to help users craft better, more effective prompts for Large Language Models (LLMs) while also raising awareness about the environmental and computational costs of AI generation.</p>

<img src="frontend/public/eu-cofunded-en.png" width="224" alt="Co-funded by the European Union">

Funded by the European Union. Views and opinions expressed are however those of the author(s) only and do not necessarily reflect those of the European Union or the European Education and Culture Executive Agency (EACEA). Neither the European Union nor EACEA can be held responsible for them.

<hr>

<h2>1. How the Web App Works (The Simple Version)</h2>

<p><a href="https://easyai-prompt-analyzer.vercel.app/">Open the public demo</a>. The features below describe this checkout. The public demo can be on an earlier release.</p>

<p>The web interface is designed to be incredibly simple and user-friendly:</p>
<ol>
    <li><strong>Input Your Prompt:</strong> You paste the prompt you intend to send to an AI (like ChatGPT, Claude, or Gemini) into the text box.</li>
    <li><strong>Instant Analysis:</strong> Once you hit submit, the app requests a quality score from TypeSafe’s Jev.</li>
    <li><strong>Get Your Score & Feedback:</strong> You receive a quality score (ranging from "Very Low" to "Excellent") along with actionable tips on how to improve it (e.g., "Add more context," "Specify formatting," or "Define a clear role").</li>
    <li><strong>See the Environmental Impact:</strong> The app estimates electricity, cooling water, CO₂ and electricity cost for the draft and a predicted or specified reply. A historical Google Search comparison puts the energy in context.</li>
</ol>

<hr>

<h2>2. Under the Hood: How the Algorithms Work</h2>

<p>The backend relies on two main algorithms: a <strong>Prompt Quality Scorer</strong> and a <strong>Resource Estimator</strong>. Here is a breakdown of how they operate.</p>

<h3>A. Prompt quality with Jev</h3>

`POST /score` handles standalone numeric literals with a zero-score rule on the server. Other drafts go to TypeSafe’s Jev in a single request. A separate question in that request checks whether two plausible explanations would cover materially different mechanisms. It affects goal credit once. Explicit overviews, definitions and delegated creative choices can still earn full credit. The rubric in `backend/jev.py` rates goal specificity (40 points), necessary inputs (30), and the expected result and consistency of requirements (30). Each criterion receives full, half or zero credit. A missing goal scores zero. A missing essential input or unusable deliverable caps the score at 40. The first suggestion addresses a blocker before a refinement. A missing source counts against inputs, and conflicting requirements count against the output. A short question or open creative brief can receive full credit. Tool suitability is a separate recommendation. The inline draft review and the website use the same scoring function.

The rubric uses clarity of context and outcome from [OpenAI’s prompting guide](https://help.openai.com/en/articles/6654000-best-practices-for-prompt-engineering-with-the-openai-api) and tests competing interpretations as studied in [CLAMBER](https://aclanthology.org/2024.acl-long.578/). The weights and thresholds are application design choices. A score measures draft readiness. Energy estimates depend on the inference workload and hardware, and actual savings require a comparison of completed tasks. [Fernandez et al., ACL 2025](https://aclanthology.org/2025.acl-long.1563/)

### Draft and conversation analysis

Choose **Analyze prompt** to see Jev’s score, feedback and resource estimates in one report. The website requests feedback on AI suitability in the same Jev call as the scoring criteria. To review a dialogue, select **Conversation** in the editor and paste up to 24,000 characters. Conversation reports cover the goal, the suitability of AI and the visible outcome.

#### Connect your own Jev key

1. Open **Connect Jev** next to the draft, or choose **Set up Jev** in the extension toolbar.
2. Open [TypeSafe API keys](https://console.typesafe.ai/keys), sign in, create a key, and copy it.
3. Paste the key and choose **Check & connect**. EasyAI verifies access with TypeSafe’s authenticated model list. Return to your draft and choose **Analyze prompt**, or enable the chat sites you want in the extension toolbar.
4. Use **Manage key** to replace or disconnect it. To revoke the key at TypeSafe, use the console.

A connected extension supplies the key for the EasyAI website and its enabled chat sites. When the extension has no key, the website continues to use its saved key. Manage key opens the settings for the credential in use. Standalone website setup keeps the key in the tab by default. **Remember on this device** saves it in this browser. Each review uses the key owner’s TypeSafe account. The EasyAI API forwards the credential in the Authorization header for that request and does not persist it. Deploy the updated API with the website and extension.

`POST /jev/connection`, `POST /score`, and `POST /review` require a personal `Authorization: Bearer <key>` header. For split development, `JEV_DEV_API` in the frontend development environment selects the local API origin for both scoring and reviews. The endpoint is `POST /review` with `mode` (`prompt` or `session`) and `text`. Each personal key has its own rolling limit of 30 reviews per minute per API worker. A local rate-limit response includes a Retry-After header in seconds.

<h3>B. The Resource & Energy Estimator</h3>
<p>The analyzer counts draft tokens with the GPT-4o tokenizer. It uses English and Russian task cues to estimate reply length. An unrecognized task uses one output token per input token and is labelled unclassified. A supplied reply length takes precedence in every language. The reference profile uses 0.21 Wh per thousand input tokens and 0.60 Wh per thousand output tokens. Each resource total and the historical Google Search comparison follow from that electricity estimate.</p>

See the [energy model and search comparison](EnergyUsageFromLLM.MD) and the [cooling water, CO₂ and cost assumptions](water-usage-and-cost.md) for formulas, sources and a worked example.

<hr>

## Run locally

Use Python 3.12 and Node.js 22.12 or later. Run the following in the repository root to start the API. The requirements install the English spaCy model. The first resource analysis downloads tokenizer data and caches it locally.

```sh
python3.12 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m uvicorn server:app --app-dir backend --host 127.0.0.1 --port 8000
```

In a second terminal, start the website. These environment variables point the website and its downloadable development extensions at the local API for analysis, Jev and community totals.

```sh
cd frontend
npm ci
export VITE_API_BASE_URL=http://127.0.0.1:8000
export JEV_DEV_API=$VITE_API_BASE_URL COMMUNITY_DEV_API=$VITE_API_BASE_URL
export VITE_SITE_ORIGIN=http://127.0.0.1:4826
npm run dev -- --host 127.0.0.1 --port 4826 --strictPort
```

Open [the local analyzer](http://127.0.0.1:4826). Connect a personal TypeSafe key for prompt scores and conversation reviews. The metrics page, community dashboard and resource API also work independently of Jev.

## Chrome and Firefox extensions

The local quickstart builds both development extensions. To rebuild them separately, run `npm run build:extensions -- --development` from `frontend` with the same environment variables. A production website build writes its unpacked extensions to `frontend/extension-dist/production/`.

- **Chrome** — Open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, and select `frontend/extension-dist/chrome`.
- **Firefox 140+** — Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select `frontend/extension-dist/firefox/manifest.json`. Firefox removes temporary add-ons when it restarts.
- **Downloadable builds** — The About page serves development ZIPs from `frontend/extension-dist/downloads` when running Vite locally and production ZIPs from `frontend/public/downloads` when building the website.

Open the EasyAI toolbar popup and enable ChatGPT, Claude or Gemini. Refresh any open chat after granting site access. After a send gesture, the extension waits for a new matching user message to appear in the conversation. It reuses the completed review of the unchanged draft in the same page or requests a score for that submission and estimates its resources. Open the chip to see the last sent prompt’s score and feedback. When the extension detects the completed reply, it counts the visible answer locally with the GPT-4o tokenizer and updates the same receipt and resource totals. Automatic counting processes the reply text locally. Choosing to review a conversation sends the selected excerpt to Jev through EasyAI. The extension stores site preferences locally. Turn a site off in the popup to stop draft analysis and remove the inline control.

Production builds use the website’s `/api` path by default. Set `VITE_SITE_ORIGIN` to the exact public origin when building the extensions for your site. For a separate API, set `VITE_API_BASE_URL` to its full URL. Local development defaults to `http://127.0.0.1:8000` behind the Vite proxy. The Vercel demo forwards `/api` to its separate API project.

## Community dashboard

The website serves public daily totals at `/community`. Contributors opt in under the extension’s privacy settings. Measured chat submissions and completed EasyAI website reports enter the public totals. The report shows its delivery status. In the popup, **Sync now** grants access to the configured site and retries outstanding contributions. A separate button lets participants contribute previously saved estimates. Historical drafts, site names and user identifiers are excluded. The extension retries pending uploads and the database deduplicates each submission. Dates use the UTC day of submission.

The API uses a local SQLite file for development (override with `COMMUNITY_SQLITE_PATH`). Configure `COMMUNITY_DATABASE_URL` with a persistent PostgreSQL connection for a Vercel deployment. The API initializes its table and index at startup. Deploy the API and website before distributing the updated extension. For split local development, set `COMMUNITY_DEV_API` to the local backend origin in `frontend/.env.development.local`. Set `VITE_SITE_ORIGIN` to the exact browser origin of the local site (including the port) when it differs from `http://127.0.0.1:4826`. Starting Vite with `npm run dev` builds an extension targeting that same community service. To rebuild that extension separately, run `npm run build:extensions -- --development` in `frontend`. Reload the unpacked extension after rebuilding. Production builds use the deployed API.

### VPS deployment

Point the site's DNS record at the VPS and allow inbound TCP ports 80 and 443. Install Docker with Compose. In the repository root create a private Compose environment file, replacing the hostname with your domain:

```sh
umask 077
printf 'SITE_DOMAIN=%s\nDB_PASSWORD=%s\n' 'impact.example.org' "$(openssl rand -hex 32)" > .env.vps
docker compose --env-file .env.vps up --build -d
docker compose --env-file .env.vps ps
```

Caddy serves the website, obtains HTTPS certificates and routes `/api` to FastAPI. PostgreSQL keeps contribution receipts in the named database volume across container restarts. Back up the database with `docker compose --env-file .env.vps exec -T db pg_dump -U easyai easyai > easyai.sql`. Keep the credentials and database volume between releases.

After bringing up the API, run `npm --prefix frontend run check:deployment -- https://YOUR_DOMAIN/api` to check the API version, all required POST routes and the live community database. On a split deployment, update the API first, then deploy the website and check its public proxy before distributing the ZIPs. Install the extension built by this deployment from the site's download links, enable Community totals and grant access to the site. Its reports and AI chat submissions then use the same domain and database as Impact.

### Coding-agent usage

The website build produces `easyai-impact.zip` alongside the extensions. Install it from **About → Bring your coding agent**. Its Python helper reads one selected local export from Codex CLI, Claude Code or OpenCode v2. Publication requires an explicit `--share API_BASE`. A development build can use the site's `/easyai-api` proxy, and the VPS deployment uses `/api`.

The collection service accepts strict numeric receipts at `POST /community/agent-usage`. Retrying an identical record preserves the original reporting day and counts. The existing summary includes agent input and output separately and returns per-agent token totals. Web reports use predicted or specified reply lengths. Chat output uses the visible answer when captured and the prediction otherwise. Agent tokens are reported by the tool. Environmental analogies cover only web and chat reports that include a resource estimate. These public, opt-in counts describe contributions and do not establish unique people, actual provider bills or measured emissions.

From the repository root, run `python -m unittest discover -s tests` in the backend environment and `node --test frontend/src/*.test.mjs` for the frontend suites. Run `npm --prefix frontend run lint` and `npm --prefix frontend run build` to check linting and create the production website and download packages.

## Legal notices for the school deployment

The website and extension packages include the same German and English [privacy notice](frontend/public/privacy.html), [Impressum](frontend/public/impressum.html) and [terms of use and estimates](frontend/public/disclaimer.html). The operator is Georg-Simon-Ohm-Berufskolleg der Stadt Köln. Its [office](https://www.gso-koeln.de/kontakt/) and [school data protection officer](https://www.gso-koeln.de/datenschutzerklaerung/) are the public contacts.

The privacy notice is a draft for the planned VPS deployment. Resolve these points with the school before public release.

- **Hosting.** The Compose deployment runs Caddy, the API and PostgreSQL on the VPS. Set the public hostname and build the extensions for it. Record the contracted host, processing and backup locations, subprocessors, logged fields and expiry of access logs and backups. Verify the actual host settings and the applicable processing agreement and transfer safeguards. The Vercel demo has a separate configuration. The retention schedule on the school's main website concerns a different service.
- **Participation and Jev.** The draft uses the school's public-task basis for technical delivery and handling enquiries. It proposes consent for optional analysis, local history and identifiable contributions. Have the school confirm the purpose-specific bases, voluntary participation and an alternative for pupils, including the applicable rules for minors, before relying on that wording. Check which party contracts with TypeSafe when a personal key is used and which safeguards cover transfer to the US. A user's opt-in does not authorize submission of someone else's personal data. [GDPR, Arts. 6, 8, 12–14, 21 and 44–49](https://eur-lex.europa.eu/eli/reg/2016/679/) · [TypeSafe DPA](https://typesafe.ai/legal/data-processing) · [Device storage under § 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html)
- **Community receipts.** The database currently keeps receipt rows without automatic expiry. The dashboard's date range is a display filter. Agree a retention period or criterion for receipts, logs and backups, and verify deletion before promising a schedule. The school privacy contact can use a receipt ID supplied with a request to help locate an identifiable contribution.

Update both language sections of the privacy notice with the confirmed details, then rebuild the site and download packages with `npm --prefix frontend run build`.

The EU funding acknowledgement uses the Commission’s original English and German emblems and the official disclaimer for each language. For future project publications, match the language of the material and check Article 17 of the signed grant agreement. [EACEA visual identity and translations](https://www.eacea.ec.europa.eu/grants/visual-identity/visual-identity-programming-period-2021-2027/european-flag-emblem-and-multilingual-disclaimer_en) · [KA2 guidance from NA beim BIBB](https://na-bibb.atlassian.net/wiki/spaces/KA2/pages/120094876)
