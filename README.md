# POIP — Product Opportunity Intelligence Platform

## Section 1 — What This Is

POIP (Product Opportunity Intelligence Platform) is a 24/7 autonomous product research platform built for Indian e-commerce resellers. It continuously scans Amazon India, Flipkart, Meesho, Google Trends, IndiaMART, and Reddit to discover physical products worth sourcing and reselling on Indian marketplaces.

The platform is designed for Indian e-commerce sellers — private label sellers, dropshippers, and resellers who want data-driven product ideas without manual research. You seed categories with product terms, and POIP's AI pipeline expands those terms, scrapes marketplace data, finds suppliers, calculates margins, and scores every product as an opportunity. The dashboard outputs a ranked list of products with margin breakdowns, supplier contacts, and full AI-generated sourcing recommendations — so you can decide what to source and where to sell it.

## Section 2 — Prerequisites

Before setting up POIP, make sure you have:

- **Node.js 18+**
- **Python 3.11+**
- **Supabase account** (free tier works)
- **Google Gemini API key** (for AI scoring and recommendations — create at [aistudio.google.com/apikey](https://aistudio.google.com/apikey))
- **Reddit API credentials** (client_id + client_secret from [reddit.com/prefs/apps](https://www.reddit.com/prefs/apps))
- **Git**

## Section 3 — Database Setup (one-time)

Follow these steps in order:

**a)** Go to [supabase.com](https://supabase.com) and create a new project. Wait for the database to finish provisioning.

**b)** In your Supabase project, go to **SQL Editor**. Open `supabase/schema.sql` from this repo, paste the full contents, and click **Run**.

**c)** In the same SQL Editor, open `supabase/rls_policies.sql`, paste the full contents, and click **Run**.

**d)** Open `supabase/seed_categories.sql`, paste the full contents, and click **Run**. This inserts 15 default product categories.

**e)** Go to **Storage** in the Supabase dashboard. Create a new bucket named exactly `reports`. Set it to **private** (not public).

**f)** Go to **Authentication > Users > Add User**. Create one user with your email and a password. This is the only login for the dashboard — there is no registration form.

## Section 4 — Run Locally

POIP runs as two services: a **FastAPI backend** (port 8000) and a **Next.js frontend** (port 3000). You need both running at the same time.

### Quick reference

| Service  | URL                          | Command                                     |
|----------|------------------------------|---------------------------------------------|
| Backend  | http://localhost:8000        | `uvicorn main:app --reload --port 8000`     |
| Frontend | http://localhost:3000        | `npm run dev`                               |
| Health   | http://localhost:8000/health | —                                           |

### Backend setup

From the project root:

```bash
cd backend
cp .env.example .env
```

Open `.env` and fill in all variables with your actual values (Supabase URL, service key, Gemini API key, Reddit credentials, etc.). See `backend/.env.example` for the full list.

For local development, set:

```bash
ENV=development
```

Create a virtual environment, install dependencies, and start the server:

```bash
python3 -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Verify the backend is running by visiting **http://localhost:8000/health** — you should see:

```json
{"status": "ok"}
```

Keep this terminal open while developing.

### Frontend setup

Open a **second terminal** from the project root:

```bash
cd frontend
cp .env.local.example .env.local
```

Open `.env.local` and fill in all 3 variables:

| Variable | Local value |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon key |
| `NEXT_PUBLIC_BACKEND_URL` | `http://localhost:8000` |

Install dependencies and start the dev server:

```bash
npm install
npm run dev
```

Visit **http://localhost:3000**. The app should redirect you to `/login`. Sign in with the Supabase user you created in Section 3f.

### After it's running

1. Go to **Categories** and verify all 15 default categories are visible.
2. Click **Add Seed Terms** on any category and add 5–10 test terms (one per line).
3. Go to the **Scheduler** page — wait 2–3 minutes for the first job to appear in the job log.
4. After ~30 minutes, check the **Products** page — scraped products should start appearing.
5. After ~2 hours, check the **Opportunities** page — scored opportunities should appear.

## Section 5 — Deployment

### Render (Backend)

1. Connect your GitHub repo to [Render](https://render.com).
2. Create a new **Web Service**.
3. Set **Root Directory** to `backend/`.
4. Set **Build Command** to: `pip install -r requirements.txt`
5. Set **Start Command** to: `uvicorn main:app --host 0.0.0.0 --port $PORT`
6. In the Render dashboard, add all environment variables from `backend/.env.example` with your production values. Set `ENV=production`.
7. **IMPORTANT:** Set up a free cron job at [cron-job.org](https://cron-job.org) pointing to `https://your-app.onrender.com/health` every 10 minutes. This prevents the Render free tier from sleeping and stopping the scheduler.

### Vercel (Frontend)

1. Connect your GitHub repo to [Vercel](https://vercel.com).
2. Set **Root Directory** to `frontend/`.
3. **Framework Preset** should auto-detect as Next.js.
4. In the Vercel dashboard, add all 3 environment variables from `frontend/.env.local.example` with your production values (`NEXT_PUBLIC_BACKEND_URL` should point to your Render URL).
5. Deploy.

## Section 6 — First Run Checklist (Production)

After both backend and frontend are deployed, complete these steps in order:

1. Visit your Vercel URL and log in with the Supabase user you created.
2. Go to the **Categories** page and verify all 15 default categories are visible.
3. Go to **Categories**, click **Add Seed Terms** on any category, and add 5–10 test terms (one per line).
4. Visit `https://your-app.onrender.com/health` and confirm it returns `{"status": "ok"}`.
5. Visit your Vercel URL > **Scheduler** page — wait 2–3 minutes for the first job to appear in the job log.
6. After ~30 minutes, go to the **Products** page — the first scraped products should start appearing.
7. After ~2 hours, go to the **Opportunities** page — the first scored opportunities should appear.
