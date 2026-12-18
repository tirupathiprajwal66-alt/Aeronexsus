# AeroNexus — Intelligent Airport Disruption Management & Recovery Platform

AeroNexus is an AI-powered airport disruption management and passenger recovery platform for global airports
It features:
- **Airport Operations Admin Dashboard** (17-page responsive React UI with Dark/Light mode)
- **Passenger Self-Service Portal** (flight search, announcements, PNR lookup, rebooking requests, demo QR check-in)
- **Live Flight Monitoring & OpenStreetMap + Leaflet Map** (OpenSky Network telemetry + weather adapters with honest `DEMO_DATA` fallback)
- **Six Specialized AI Agents via LangGraph & Groq Llama 3.3** (Flight Delay → Passenger → Gate → Baggage → Crew → Resolution → Human Approval)
- **Security, CSV/PDF Reports & Audit Logs**

---

## Project Structure

```text
GOOGLERS/
├── backend/
│   ├── app/
│   │   ├── agents/       # 6 LangGraph AI agent nodes + shared state
│   │   ├── api/          # Flask REST blueprints (health, auth, operations, monitoring, agents, communications)
│   │   ├── models/       # SQLAlchemy tables (SQLite dev / PostgreSQL prod)
│   │   ├── services/     # OpenSky, Weather, Notifications, QR, Reports, Demo Seeder
│   │   ├── utils/        # Token auth, RBAC, and AuditLog helpers
│   │   └── workflows/    # Sequential LangGraph StateGraph orchestration
│   ├── config/           # Environment-based Flask configuration
│   ├── tests/            # Automated pytest suites (foundation through security)
│   ├── Procfile          # Gunicorn production start command
│   └── requirements.txt  # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/   # Reusable DataTable, Charts, StatusBadge, PageHeader
│   │   ├── hooks/        # Global AeroContext (theme, auth, notifications, airport filter)
│   │   ├── layouts/      # Responsive Sidebar + Topbar shell
│   │   ├── pages/        # All 17 application pages
│   │   └── services/     # REST API client
│   ├── vercel.json       # SPA routing configuration for Vercel
│   └── package.json
├── render.yaml           # One-click Render Blueprint (Backend + Managed PostgreSQL)
├── .env.example          # Environment variable template (never commit .env!)
└── README.md
```

---

## Local Setup Guide (Windows PowerShell)

### 1. Environment Variables
Copy `.env.example` to `.env` in the root folder and optionally add API keys:
- `GROQ_API_KEY` — enables Groq Llama 3.3 reasoning in the 6 AI agents (free tier at console.groq.com)
- `OPENSKY_USERNAME` / `OPENSKY_PASSWORD` — optional OpenSky Network credentials
- `OPENWEATHER_API_KEY` — optional live airport weather
- `SMTP_*` / `WHATSAPP_*` — optional real Email / WhatsApp delivery

When keys are omitted, AeroNexus automatically runs in clearly labelled **`DEMO_DATA`** mode without fabricating live data or fake deliveries.

### 2. Start the Flask Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py
```
Verify backend health at `http://127.0.0.1:5000/api/health`.

### 3. Start the React Frontend (in a second PowerShell window)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
Open **`http://localhost:5173/`** in your browser.

### Demo Login Accounts
- **Admin Operations Manager:** `admin` / `Admin@123`
- **Passenger Demo Account:** `aarav` / `Passenger@123`

### 4. Run Automated Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

---

## Public Cloud Deployment Guide (Beginner-Friendly)

AeroNexus is pre-configured for **Render (Flask Backend + PostgreSQL)** and **Vercel (React Frontend)**:

### Step 1: Push Your Code to GitHub
1. Install **Git** (`winget install --id Git.Git -e`) if not already installed.
2. Create a new repository on GitHub (e.g., `aeronexus`).
3. Confirm `.env` is ignored by `.gitignore` (never upload secrets!).
4. Run inside `GOOGLERS/`:
   ```powershell
   git init
   git add .
   git commit -m "Initial AeroNexus release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/aeronexus.git
   git push -u origin main
   ```

### Step 2: Deploy Backend + PostgreSQL on Render
1. Sign in to **render.com** → click **New + → Blueprint** → connect your GitHub repository.
2. Render automatically reads `render.yaml`, creates the managed **PostgreSQL** database (`aeronexus-db`), and deploys **`aeronexus-backend`** using `gunicorn`.
3. Wait until `/api/health` returns `200 OK` and copy your Render URL (for example, `https://aeronexus-backend.onrender.com`).

### Step 3: Deploy Frontend on Vercel
1. Sign in to **vercel.com** → click **Add New → Project** → import your GitHub repo.
2. Set **Root Directory** to `frontend`.
3. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://aeronexus-backend.onrender.com/api`
4. Click **Deploy**. Copy your live Vercel URL (e.g., `https://aeronexus.vercel.app`).

### Step 4: Connect CORS on Render
1. Open **Render Dashboard → `aeronexus-backend` → Environment**.
2. Set `CORS_ORIGINS` = `https://aeronexus.vercel.app` (your exact Vercel URL, no trailing slash).
3. Save — Render restarts automatically and your public app is live!

---

## Troubleshooting
- **CORS error in browser:** Make sure `CORS_ORIGINS` on Render matches your exact Vercel `https://...` URL and `VITE_API_BASE_URL` ends with `/api`.
- **Database connection on Render:** `backend/config/settings.py` automatically converts `postgres://` and `postgresql://` into `postgresql+psycopg://` for SQLAlchemy 2.0 + `psycopg` 3.
- **Cold start delay:** Render's free tier sleeps after 15 minutes of inactivity; the first request takes ~30 seconds to wake up.
