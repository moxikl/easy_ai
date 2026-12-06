# Deployment

## Docker Compose

Point the hostname at the server and allow inbound TCP ports 80 and 443. From the repository root, copy [the environment example](../.env.vps.example) to `.env.vps`. Set `SITE_DOMAIN` to the public hostname and `DB_PASSWORD` to a random hex string from `openssl rand -hex 32`. Restrict access to the file.

```sh
chmod 600 .env.vps
docker compose --env-file .env.vps up --build -d
docker compose --env-file .env.vps ps
```

Caddy serves the website, obtains HTTPS certificates, and forwards `/api` to FastAPI. The build uses the public hostname for the extension ZIPs. PostgreSQL keeps receipts in the `database` volume. Preserve the environment file and volumes between releases. To back up receipts:

```sh
docker compose --env-file .env.vps exec -T db pg_dump -U easyai easyai > easyai.sql
```

## Split hosting

For Vercel, use separate projects rooted at `backend/` and `frontend/`. Set `COMMUNITY_DATABASE_URL` on the API to a persistent PostgreSQL connection. Update the `/api` rewrite in [the website's Vercel config](../frontend/vercel.json) to point to that API. The API creates the community tables and indexes on startup.

The website expects a same-origin `/api` proxy by default. To point a build directly at a separate HTTPS API, set `VITE_API_BASE_URL` and configure the allowed website origin in [the API app](../backend/server.py). Set `VITE_SITE_ORIGIN` to the public website origin for the extension downloads. A separate collection service can use `backend/community_server.py` with `backend/requirements-community.txt`.

## Build outputs

Run `npm --prefix frontend ci` once, then `npm --prefix frontend run build` for a production build.

| Output | Location |
| --- | --- |
| Website | `frontend/dist/` |
| Unpacked production extensions | `frontend/extension-dist/production/{chrome,firefox}/` |
| Production ZIP downloads | `frontend/dist/downloads/` |
| Local extension and agent ZIPs | `frontend/extension-dist/downloads/` after the development build |

The agent ZIP bundles the helper for Codex CLI, Claude Code, and OpenCode v2 exports. Sharing requires an explicit `--share API_BASE`. The website publishes the download and setup instructions in **About → Bring your coding agent**.

## Release checks

Deploy the API and website, then run a smoke check against the public proxy URL:

```sh
npm --prefix frontend run check:deployment -- https://impact.example.org/api
```

The check verifies the API version, OpenAPI routes, and community database response. Download the extensions from the deployed site and verify setup, analysis, and opt-in contribution delivery before distributing them. For the school deployment, review the [school notices](school-deployment.md).
