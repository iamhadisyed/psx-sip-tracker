# PSX / KTrade SIP Tracker

Local-first SIP tracker for Pakistan Stock Exchange holdings. The UI lives in `/frontend`, the database/API is Google Sheets + `apps-script/Code.gs`, and GitHub Actions can refresh PSX prices and publish the static frontend.

## Local preview

```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Keep `VITE_USE_MOCK_DATA=true` until the Apps Script web app is ready.

## Deployment & Secrets Checklist

Do not commit real URLs, passwords, PATs, or sync tokens. Store them only in GitHub Secrets or Apps Script Script Properties.

### GitHub Repository Secrets

Settings → Secrets and variables → Actions:

| Secret | Used by | Purpose |
|---|---|---|
| `APPS_SCRIPT_URL` | `update-prices.yml` | Deployed Apps Script web app URL |
| `VITE_APPS_SCRIPT_URL` | `deploy.yml` | Same web app URL, baked into the GitHub Pages frontend build |
| `SYNC_TOKEN` | `update-prices.yml` | Shared secret for `get_symbols` and `update_prices` |

### Apps Script Script Properties

Apps Script → Project Settings → Script Properties:

| Property | Purpose |
|---|---|
| `SYNC_TOKEN` | Must match the GitHub `SYNC_TOKEN` secret |
| `GITHUB_OWNER` | GitHub user or org that owns this repository |
| `GITHUB_REPO` | Repository name |
| `GITHUB_WORKFLOW_FILE` | `update-prices.yml` |
| `GITHUB_PAT` | Fine-grained or classic PAT that can dispatch the workflow |

Optional: `GITHUB_REF` (defaults to `main`).

### Enable GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Set **Source** to **GitHub Actions**.
4. Add the repository secrets above.
5. Run **Deploy GitHub Pages** (`deploy.yml`) or push to `main`.

Price updates run Monday–Friday at 4:30 PM PKT via `update-prices.yml`, and can also be started with **workflow_dispatch** from the dashboard **Fetch Latest Rates** button after Apps Script is configured.
