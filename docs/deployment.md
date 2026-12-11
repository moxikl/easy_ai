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

## Contact form delivery

The form submits to `/api/contact` on the website. Keep the same-origin rewrite to the FastAPI app and set the variables below on the backend. For Docker Compose use `.env.vps`. For Vercel set them in the backend project's environment.

| Variable | Value |
| --- | --- |
| `CONTACT_SMTP_URL` | Authenticated relay URL. Use `smtp://user:password@relay.example.org:587` for STARTTLS or `smtps://user:password@relay.example.org:465` for implicit TLS. URL-encode special characters in the credentials. |
| `CONTACT_FROM` | Sender address authorized by the relay. |
| `CONTACT_TO` | The operator's private receiving address. |

After redeploying, submit a test message at `/contact.html` and check the receiving inbox. Replies go to the visitor’s address via the Reply-To header. Use the site origin when building the extension and agent downloads so their Impressum links lead to the deployed form.

## Build outputs

Run `npm --prefix frontend ci` once, then `npm --prefix frontend run build` for a production build.

| Output | Location |
| --- | --- |
| Website | `frontend/dist/` |
| Unpacked production extensions | `frontend/extension-dist/production/{chrome,firefox}/` |
| Production ZIP downloads | `frontend/dist/downloads/` |
| Local extension and agent ZIPs | `frontend/extension-dist/downloads/` after the development build |

The extension ZIPs from GitHub Actions use the quickstart website at `http://127.0.0.1:4826` and API at `http://127.0.0.1:8000`. Start the API before reviewing a prompt. For other users, distribute the ZIPs from your Docker deployment, which use its HTTPS address.

Headings use Pix32 when installed on the device and otherwise use the bundled Bitcount font. Work Sans supplies the interface text. A private website build can also load Pix32 from `frontend/public/pixel/Pix32.ttf`. Public extension ZIPs include the open-license fonts.

The agent ZIP bundles the helper for Codex CLI, Claude Code, and OpenCode v2 exports. Sharing requires an explicit `--share API_BASE`. The website publishes the download and setup instructions in **About → Bring your coding agent**.

## Release checks

Deploy the API and website, then run a smoke check against the public proxy URL:

```sh
npm --prefix frontend run check:deployment -- https://impact.example.org/api
```

The check verifies the API version, OpenAPI routes, and community database response. Download the extensions from the deployed site and verify setup, analysis, and opt-in contribution delivery before distributing them. For the school deployment, review the [school notices](school-deployment.md).
