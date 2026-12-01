# Smart Garbage – Hongasandra Ward (Pilot)

Residents scan a QR code on the garbage vehicle, register their household once, and submit a waste handover (waste type, photo, GPS). The ward officer sees the submissions on a dashboard.

Demo build. It is not an official BBMP application.

```
backend/    FastAPI + PostgreSQL (Render + Neon)
frontend/   React + Vite (Netlify)
qr/         script that makes the vehicle QR code
```

| URL | Who |
|---|---|
| `/s/<code>` | Resident: opened by a vehicle's QR code (codes V1, V2, … from **Vehicles & QR**) |
| `/officer` | Officer dashboard |

## Run locally

Needs Python 3.12, Node 20+, and a Postgres database (a free Neon database works).

```bash
# backend
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env            # then fill in DATABASE_URL etc.
python app.py                     # http://localhost:8000/docs

# frontend (second terminal)
cd frontend
npm install
npm run dev                       # http://localhost:5173/officer
```

Tables are created automatically when the backend starts. There are no vehicles until an officer adds one under **Vehicles & QR**; the first one gets code V1.

Database changes go in `backend/migrations/` as new numbered files (`002_add_x.sql`, …). Never edit a file that has already run. `python migrate.py` applies pending files, and the backend also applies them on startup.

## Deploy

### 1. Neon (database)
1. Create a project at neon.tech.
2. Copy the connection string (`postgresql://...?sslmode=require`).

### 2. Render (backend)
1. New → Web Service → connect this repo.
2. Settings:
   - Root directory: `backend`
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - Instance type: Free
3. Environment variables:
   - `DATABASE_URL`: the Neon connection string
   - `JWT_SECRET`: click "Generate"
   - `OFFICER_EMAIL`: officer login email
   - `OFFICER_PASSWORD`: officer login password
   - `PHOTO_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`: the photo bucket (see "Photos" below)
4. Deploy, then open `https://<service>.onrender.com/api/health` and check it returns `"status": "success"`.
5. Settings → Auto-Deploy: **Off**. GitHub Actions triggers deploys (see "Auto-deploy" below).

### 3. Netlify (frontend)
1. Edit `frontend/public/_redirects`: replace `YOUR-RENDER-SERVICE` with the Render service name, then commit.
2. Build once locally (`cd frontend && npm run build`), then in Netlify: Add new project → Deploy manually → drop the `frontend/dist` folder. Don't import the repo: Netlify would then build every push itself, and pushes would cost credits twice.
3. Open `https://<site>.netlify.app/officer`, add a vehicle under **Vehicles & QR**, and scan its QR code with a phone.

Netlify forwards `/api/*` to Render, so the browser treats the backend as the same site. The officer login cookie therefore works on iPhones too, and no CORS setup is needed.

### Auto-deploy (GitHub Actions)

`.github/workflows/deploy.yml` runs on every push to `main` and deploys only what changed:

| Changed | What runs |
|---|---|
| `backend/migrations/**` | migrations on Neon, before anything else deploys |
| other `backend/**` | import check, then Render deploy hook |
| `frontend/**` | build in Actions, then upload to Netlify |

If a migration fails, nothing deploys. Pushes that only change docs or `qr/` don't start the workflow. To deploy everything, open the Actions tab and choose Deploy → Run workflow.

Repo secrets (Settings → Secrets and variables → Actions):

| Secret | Where to find it |
|---|---|
| `DATABASE_URL` | Neon connection string (same as on Render) |
| `RENDER_DEPLOY_HOOK_URL` | Render service → Settings → Deploy Hook |
| `NETLIFY_AUTH_TOKEN` | Netlify → User settings → Applications → Personal access tokens |
| `NETLIFY_SITE_ID` | Netlify project → Project configuration → Project ID |

Free-plan limits to watch:

- **Netlify** (tightest): 300 credits a month. Each production deploy costs 15, so about 20 frontend deploys a month. Bandwidth and requests also use credits, and the `/api` proxy counts too, including photos. When credits run out, the site pauses until next month. Group frontend changes into fewer pushes, or add `[skip ci]` to a commit message to skip deploying it. Usage: Netlify → Team → Usage & billing.
- **Render**: 500 build minutes a month. Each deploy takes a few minutes.
- **GitHub Actions**: free for this public repo.
- **Neon**: a migration run wakes the database for a few seconds.

### 4. QR codes
In the officer dashboard, open **Vehicles & QR**, add the vehicle number, then print or download its QR code. Codes run V1, V2, V3, … in the order vehicles are added.

## Before the demo

- Render's free plan sleeps after 15 minutes without traffic, and waking takes about 30 seconds (the app shows "Connecting to server…"). A [cron-job.org](https://cron-job.org) job keeps it awake during the day:
  - URL: `https://smart-g-1.onrender.com/api/health` (Render directly, not the Netlify site, so it uses no Netlify credits)
  - Schedule: minutes 10, 20, 30, 40, 50, 59 of hours 6–20, time zone Asia/Kolkata. Pings must be under 15 minutes apart.
  - This uses about 470 of Render's 750 free hours a month. `/api/health` doesn't touch the database, so Neon still pauses when idle.
  - Outside those hours the server sleeps. Before a demo outside 6 AM–9 PM, open the site about 2 minutes early.
- GPS only works over HTTPS (Netlify provides this). The resident must tap "Allow". If they don't, the submission still goes through and is marked "No GPS".
- Every scan starts with the meter number. A registered meter fills in the household details automatically; a new one opens the registration form. The phone pre-fills the last meter number it used.

## Photos

The phone resizes each photo (max 1280 px, JPEG) before upload. The backend checks it is a real image under 2 MB and saves it in the private Neon Object Storage bucket `uploads`, under `submissions/<year>/<month>/<random>.jpg`. Postgres keeps only the file's key (`submissions.photo_key`).

When the officer opens a photo, `/api/submission_photo/<id>` checks the login and redirects to a signed link that works for one hour, so the image loads straight from the bucket and never passes through Render or Netlify.

Photos saved before the bucket was set up were copied with `python move_photos.py` (run from `backend/`; safe to run again). Their original bytes are still in `submissions.photo`. After checking the photos in the dashboard, `python move_photos.py --clear` empties them.

Without `PHOTO_BUCKET`, the backend stores photos in Postgres as before.

## Notes

- Photos: see below.
- There is no OTP for residents yet. Anyone with the QR link can register or submit.
- "Today" on the dashboard uses India time (Asia/Kolkata).
