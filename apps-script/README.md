# PSX SIP Tracker — Google Sheets + Apps Script API

This folder is the zero-cost backend: one Google Sheet as the database, and `Code.gs` as the JSON API. Do not put passwords, GitHub PATs, or `SYNC_TOKEN` values in source files.

## 1. Create the Sheet and paste the script

1. Create a new Google Sheet, for example `PSX SIP Tracker`.
2. Open **Extensions → Apps Script**.
3. Delete the default `Code.gs` contents and paste the full contents of [`Code.gs`](./Code.gs).
4. Save the project.

## 2. Create the tabs

1. In the Apps Script editor, select `setupSheets` in the function dropdown.
2. Click **Run**.
3. Approve the requested Sheets permissions.
4. Return to the spreadsheet and confirm these tabs exist:
   - `Config`
   - `Holdings`
   - `Trades`
   - `Dividends`
   - `Schedules`
   - `Prices`

`setupSheets()` is safe to run again. It creates missing tabs and seeds starter PSX rows only when a tab is empty.

You can also use the **SIP Tracker → Setup sheets** menu after reloading the spreadsheet.

## 3. Configure Script Properties

In Apps Script: **Project Settings → Script Properties**. Add:

| Property | Purpose |
|---|---|
| `SYNC_TOKEN` | Shared secret for the upcoming GitHub Actions price fetcher (`get_symbols`, `update_prices`) |
| `GITHUB_OWNER` | GitHub user or org that will own the price-refresh workflow |
| `GITHUB_REPO` | Repository name |
| `GITHUB_WORKFLOW_FILE` | Workflow file name, for example `price-refresh.yml` |
| `GITHUB_PAT` | GitHub personal access token with permission to dispatch that workflow |
| `GITHUB_REF` | Optional. Branch to dispatch. Defaults to `main` |

Leave these values out of `Code.gs`. The script reads them with `PropertiesService.getScriptProperties()`.

## 4. Deploy as a Web App

1. Click **Deploy → New deployment**.
2. Select type **Web app**.
3. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone
4. Click **Deploy** and authorize UrlFetch / Sheets access if prompted.
5. Copy the Web App URL. A later frontend task will store it in `VITE_APPS_SCRIPT_URL`. Do not commit that URL if you treat it as private.

After changing `Code.gs`, use **Deploy → Manage deployments → Edit → New version**.

## 5. First-time password

`password_hash` starts blank. Call `setup_password` once, then `login`.

POST JSON is preferred:

```json
{ "action": "setup_password", "password": "choose-a-local-password" }
```

```json
{ "action": "login", "password": "choose-a-local-password" }
```

`login` returns `{ "ok": true, "token": "..." }`. Send that token on later user actions.

GET also works for quick tests:

```
?action=login&password=choose-a-local-password
```

## 6. API actions

User / session token:

- `dashboard`
- `stock_details` (`symbol`)
- `add_trade` (`symbol`, `quantity`, `price_pkr`, optional `trade_type`, `date`, `notes`)
- `add_dividend` (`symbol`, `net_amount_pkr`, optional `date`, `notes`)
- `update_config` (`monthly_sip_pkr` and/or `installments_per_month`, optional `symbol` + `target_pct`)
- `heartbeat`
- `trigger_price_refresh`

Public until the password is set:

- `setup_password`
- `login`

GitHub Actions, using `SYNC_TOKEN` from Script Properties:

- `get_symbols`
- `update_prices` (`prices`: `[{ "symbol", "current_price", "day_change_pct" }]`)

KTrade Classic fees are calculated in `add_trade`: PKR 0.03/share when price ≤ 20, otherwise 0.15% of traded value, plus 15% SST on the brokerage fee.

`heartbeat` marks prices stale after 15 minutes. `trigger_price_refresh` dispatches the GitHub workflow and enforces a 3-minute cooldown through `last_sync_trigger`.
