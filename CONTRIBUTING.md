# Contributing to EasyAI

Start with the [local quickstart](README.md#quickstart). Keep changes focused on one issue and describe the behavior you verified in the pull request.

## Development configuration

The development website runs at `http://127.0.0.1:4826` and proxies API requests to `http://127.0.0.1:8000`. These settings also drive the development extension builds.

| Setting | Purpose |
| --- | --- |
| `VITE_SITE_ORIGIN` | Exact website origin for the extension, including any custom development port |
| `VITE_API_BASE_URL` | API base URL used by the local proxy and extension build |
| `JEV_DEV_API` | Optional separate development origin for Jev connection, scoring, and review |
| `COMMUNITY_DEV_API` | Optional separate development origin for community routes |
| `COMMUNITY_SQLITE_PATH` | Optional path for the API's local SQLite database. Defaults to `backend/community.sqlite3`. |

For overrides, copy [the frontend example](frontend/.env.example) to `frontend/.env.development.local`. When changing the website port, change `VITE_SITE_ORIGIN` and pass the same port to `npm --prefix frontend run dev -- --port <port>`. Run `npm --prefix frontend run build:extensions -- --development` to rebuild without restarting Vite, then reload the unpacked extension.

The website uses Pix32 when you place the project font at `frontend/public/pixel/Pix32.ttf`. A fresh checkout uses Bitcount Prop Single. The local font stays out of Git and the browser extension downloads.

## Checks

Run these commands from the repository root after installing the dependencies in the quickstart:

```sh
source backend/.venv/bin/activate
python -m unittest discover -s tests
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
npm --prefix frontend run test:packages
```

The Python and JavaScript tests share [resource profile fixtures](tests/resource_cases.json). The CI workflow runs the offline suites and verifies the ZIP downloads from the production build. For an optional live comparison of the Jev scoring prompts, set `TYPESAFE_API_KEY` locally and run `python tests/jev_calibration.py`. Pass `examples`, `evidence`, or `assumptions` to run a single variant. Each variant makes one live Jev request per case.

## Git workflow

Use `main` as the integration branch and work on short-lived branches. Keep commits scoped to one change. Open a pull request with a short summary, checks run, and browser screenshots for visual changes. Merge after CI and review, then remove the topic branch. Keep local credentials, databases, and generated packages out of commits.

The extension manifest takes its version from [the frontend package](frontend/package.json). Update it with `npm --prefix frontend version <version> --no-git-tag-version` when preparing a release, then build the archives for the intended deployment origin. [Release checks](docs/deployment.md#release-checks).
