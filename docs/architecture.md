# Architecture

EasyAI has a React website, a Manifest V3 browser extension, a FastAPI service, and a Python helper for coding-agent usage exports. The website and extension use the same resource profile and Jev clients.

| Path | Responsibility |
| --- | --- |
| [`backend/server.py`](../backend/server.py) | FastAPI app, health check, analysis, and scoring routes |
| [`backend/estimate_token/`](../backend/estimate_token/) | GPT-4o tokenization, reply forecasting, and resource estimates |
| [`backend/jev.py`](../backend/jev.py) | TypeSafe requests, per-worker review limits, and draft or conversation scoring |
| [`backend/community.py`](../backend/community.py) | Receipt validation, persistence, deduplication, and daily totals |
| [`frontend/src/app/`](../frontend/src/app/) | Website routes, API configuration, and the extension bridge |
| [`frontend/src/features/`](../frontend/src/features/) | Analyzer, reports, and community impact |
| [`frontend/src/shared/`](../frontend/src/shared/) | Clients, resource profile, and presentation helpers used by the website and extension |
| [`frontend/extension/`](../frontend/extension/) | Browser entry points, chat integration, local history, and contribution delivery |
| [`frontend/scripts/`](../frontend/scripts/) | Browser and agent packaging, plus the deployment smoke check |
| [`frontend/skills/easyai-impact/`](../frontend/skills/easyai-impact/) | Coding-agent helper and installation instructions |

## Analysis

The website sends the draft to `POST /analyze` for resource estimates and requests the score separately. The API counts input tokens and estimates reply length from English or Russian task cues. An unclassified prompt uses one output token per input token. An explicit `output_tokens` takes precedence, including zero. The [electricity model](methodology/electricity.md) and [water, carbon, and cost notes](methodology/water-carbon-and-cost.md) describe the reference scenario. Figures are estimates for inference under those assumptions.

Draft scoring and prompt review share the Jev scorer. The rubric assigns up to 40 points for the goal, 30 for essential inputs, and 30 for the expected result. Missing essentials and ambiguous instructions can cap the score. Specificity sets a ceiling based on how fully the draft defines success. Tool suitability is reported separately. Standalone numeric literals can be scored locally. The approach draws on research on ambiguity and task-level cost. [CLAMBER](https://aclanthology.org/2024.acl-long.578/) · [Fernandez et al., ACL 2025](https://aclanthology.org/2025.acl-long.1563/).

The website keeps a Jev key in the tab unless the owner chooses **Remember on this device**. A configured extension can handle requests on the website's behalf using the key in extension storage. The API forwards the key to TypeSafe for each authorized request and does not persist it. The API limits review requests to 30 per key per minute per worker and sends `Retry-After` on a local rate limit.

## Browser receipts and community totals

The content script confirms a send gesture against a new matching user message. The background script records a forecast and replaces it with a local token count when a completed reply is available. The pixel glass reflects estimated cooling water across the current tab session. Disabling the extension for that site or reloading the tab resets the meter.

When a participant opts in, the extension shares numeric receipts with the community API. The API groups them by UTC day and deduplicates by receipt ID. Pending receipts retry after delivery failures. Prompt and reply text remain outside the community ledger. Coding-agent usage has separate token totals. The environmental analogies use receipts from the analyzer and browser chats.

## API routes

The running FastAPI app publishes its full OpenAPI schema at `/openapi.json` and the interactive reference at `/docs`.

| Route | Request |
| --- | --- |
| `GET /health` | Reports health and API version |
| `POST /analyze` | `prompt` and optional `output_tokens` |
| `POST /jev/connection` | Verifies access with the personal key |
| `POST /score` | `prompt` and optional `include_feedback` |
| `POST /review` | `mode` (`prompt` or `session`) and `text`, up to 24,000 characters |
| `GET /community/summary?days=30` | Daily and aggregate totals over 1–365 days |
| `POST /community/contributions` | Opt-in web and chat resource receipts |
| `POST /community/agent-usage` | Opt-in coding-agent token receipts |

The Jev connection, score, and review routes require `Authorization: Bearer <key>`.
