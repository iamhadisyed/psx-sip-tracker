# PSX SIP Tracker — frontend

Local-first React + TypeScript + Vite + Tailwind app for reviewing the KTrade SIP dashboard.

## Run locally

```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Mock data is on by default (`VITE_USE_MOCK_DATA=true`).

## Build

```bash
npm run build
```

Do not put Apps Script URLs, passwords, or GitHub tokens in source. Leave `VITE_APPS_SCRIPT_URL` empty until a later task.
