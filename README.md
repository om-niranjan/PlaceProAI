# PlacePro AI RecruitX

React/Vite frontend with a Node/Express API, MongoDB Atlas persistence and a Python/FastAPI resume NLP service.

## Local development

Requirements: Node.js 20+, Python 3.13, MongoDB Atlas or local MongoDB, and a Firebase project with Authentication enabled.

1. Copy `.env.example` to `.env` and set the Vite API URL and Firebase web configuration.
2. Copy `backend/.env.example` to `backend/.env`. Set `MONGODB_URI`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `CORS_ORIGINS`, and the NLP shared key. Keep all `.env` files untracked.
3. Copy `nlp-service/.env.example` to `nlp-service/.env` and set the same NLP shared key.

Start three terminals from the repository root:

```powershell
# Terminal 1: NLP
cd nlp-service
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2: API
cd backend
npm ci
npm run dev

# Terminal 3: frontend
npm ci
npm run dev
```

Health checks: frontend `http://localhost:5173`, API `http://localhost:4000/api/health`, NLP `http://localhost:8000/health`.

The API can load a local ignored Firebase Admin key file with `FIREBASE_SERVICE_ACCOUNT_FILE=../<service-account-file>.json`; production should use the Render secret `FIREBASE_SERVICE_ACCOUNT_JSON`.

### First administrator setup

Privileged roles cannot be selected during public registration. To initialize the first administrator, run the following once from PowerShell in the backend directory after `backend/.env` contains the trusted Firebase Admin credential, `FIREBASE_PROJECT_ID`, and the intended MongoDB URI:

```powershell
cd backend
$env:ADMIN_EMAIL = "the-trusted-admin-email"
npm run bootstrap:admin
Remove-Item Env:ADMIN_EMAIL
```

The command resolves that email through Firebase Authentication and creates or promotes its MongoDB account only when no active administrator already exists. Later role changes must be made by an existing administrator in the dashboard. Sign out and back in after provisioning so the dashboard reloads the assigned role.

## Environment variables

### Frontend (`.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Public API base URL including `/api`. |
| `VITE_FIREBASE_API_KEY` | Firebase web app API key. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain. |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase sender ID. |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID. |
| `VITE_FIREBASE_MEASUREMENT_ID` | Optional Analytics measurement ID. |

### Backend (`backend/.env` or Render environment)

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port. Render supplies this automatically. |
| `MONGODB_URI` | Atlas URI whose database path selects the intended database. |
| `CORS_ORIGINS` | Comma-separated exact frontend origins. |
| `FIREBASE_PROJECT_ID` | Project used to verify Firebase ID tokens. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Private service-account JSON; secret. |
| `NLP_SERVICE_URL` | Base URL of the private/public FastAPI service. |
| `NLP_API_KEY` | Shared secret for API-to-NLP requests. |
| `RESEND_API_KEY` | Optional Resend API key for outbound notification email. Omit it for in-app-only notifications. |
| `NOTIFICATION_EMAIL_FROM` | Sender identity verified in Resend. |

### NLP service (`nlp-service/.env` or Render environment)

| Variable | Purpose |
| --- | --- |
| `NLP_API_KEY` | Must match the backend key. Leave unset only for isolated local development. |
| `PORT` | Render supplies this automatically. |

## Production deployment

### 1. MongoDB Atlas

Use the existing Atlas cluster or create a dedicated production database and database user. Put the database name in the URI path, e.g. `/placepro_recruitx`. Restrict the database user's permissions to that database and configure Atlas network access for the hosting environment. Never commit the URI.

### 2. Firebase

Use Firebase project `placeproai-9fb24` configured in `src/firebase.js` and `.env.example`. Enable Email/Password, Google, and Facebook providers if all three sign-in methods will be offered, and register the Vercel production domain in Firebase Auth authorized domains. Firebase is used for identity only; user profiles and application data are stored through the MongoDB API, so Firestore setup is not required. In Firebase Project Settings → Service accounts, generate an Admin SDK credential from this same project and store it only as `FIREBASE_SERVICE_ACCOUNT_JSON` in Render. The Admin credential currently available to the local test environment belongs to a different Firebase project; do not deploy that credential with this configuration. The frontend web config is public configuration; the service account is a private secret.

### 3. Render services

The root `render.yaml` defines `placepro-api` and `placepro-nlp` web services with their build/start commands and health paths. In Render, create a Blueprint from the repository and supply the prompted secret variables:

- API: `MONGODB_URI`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `NLP_SERVICE_URL`, `NLP_API_KEY`, `CORS_ORIGINS`; optionally configure `RESEND_API_KEY` and `NOTIFICATION_EMAIL_FROM` for notification email.
- NLP: `NLP_API_KEY` (same generated random value as the API).

After the NLP service deploys, set `NLP_SERVICE_URL` on the API to its HTTPS `onrender.com` URL. Set `CORS_ORIGINS` to the exact Vercel production origin (and any required preview origins). The API health path is `/api/health`; NLP health path is `/health`.

### 4. Vercel frontend

Import the repository into Vercel as a Vite project. `vercel.json` sets `npm run build`, output `dist`, and an SPA rewrite for React Router deep links. Set these Vercel environment variables for Production (and Preview if wanted):

- `VITE_API_URL=https://<placepro-api-host>.onrender.com/api`
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, and optional `VITE_FIREBASE_MEASUREMENT_ID`.

Redeploy after changing Vite environment variables; they are embedded at build time. Confirm browser requests reach the API and CORS permits only the intended site origins.

## Checks

Detailed route reference and a REST Client smoke-test file are in [`docs/API.md`](docs/API.md) and [`docs/API.http`](docs/API.http).

```powershell
npm ci
npm run build
cd backend; npm ci; node --check src/server.js; node --check src/routes/api.js
cd ..\nlp-service; py -3.13 -m pip install -r requirements.txt; py -3.13 -m pytest -q
```

NLP tests use generated, real PDF and DOCX documents. Live deployment verification still requires valid Atlas, Firebase Admin, and Render/Vercel environment configuration.

Run backend provider tests with `npm run test:unit` in `backend`. For a full live integration run, start the Atlas-connected API and NLP service, then run `npm run test:e2e` in `backend`. It creates temporary synthetic Firebase accounts and Mongo records and removes them during cleanup. Do not run it against a production tenant with real users unless you have reviewed the script and environment first.

## Current deployment limitations

- Resume upload stores the original PDF/DOCX in MongoDB GridFS, exposes owner/recruiter-authorized downloads, and lets students delete the file and extracted text. Retention scheduling and inline preview are not configured.
- OCR for scanned PDFs is not configured; the service reports that OCR is required.
- Firebase ID-token verification in production requires `FIREBASE_SERVICE_ACCOUNT_JSON`; local setup can point `FIREBASE_SERVICE_ACCOUNT_FILE` at an ignored credential file. The first admin must be provisioned once with the secure `bootstrap:admin` command; self-registration cannot grant privileged roles.
- Student/recruiter job and application flows, student profile corrections, eligibility/NLP matching, private resume access/deletion, in-app notifications/interviews, admin account management and database-backed admin analytics, placement drives with server-side search/status/branch filters and pagination, role-targeted announcements, aggregate CSV/PDF reports and admin audit history use the API. Recruiter candidate search, status/eligibility filters, ranking sorts and pagination are server-backed.
- Eligible candidates are ranked on request with explainable criteria scores and recruiter-configurable weights; ranking snapshots/history are persisted. Resend email delivery is optional and only covers registration, resume processing, application, and interview notifications when configured. Notifications for all other system events are still pending.
- Configure Firebase provider/domain settings, MongoDB backups, resume retention policy, and monitoring before onboarding real users.
