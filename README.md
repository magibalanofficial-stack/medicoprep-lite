# MedicoPrep Lite — Study Atlas

Local and Render-ready single-user medical study web app built with **Python, FastAPI, SQLite, PyMuPDF, and plain HTML/CSS/JS**.

## Local Development (Windows PowerShell)

```powershell
cd m:\WORKS\kkmed
Copy-Item .env.example .env
# Add your LLM_API_KEY and LLM_MODEL (e.g. gemini-3.5-flash-lite) to .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8002
```

Open **http://127.0.0.1:8002**. Locally, login is disabled unless you set `APP_PASSWORD`.

### Fresh virtual environment

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
```

## Deploy to Render (Free Web Service)

1. Push this repo to GitHub/GitLab (confirm `.env` and `data/` are NOT committed — both are in `.gitignore`).
2. Create a **New Web Service** on Render pointing at this repo (or use the included [`render.yaml`](render.yaml) Blueprint).
3. Render settings:
   - **Python version:** pinned via [`.python-version`](.python-version) (`3.12.8`)
   - **Build command:** `pip install -r requirements.txt`
   - **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health check path:** `/health`
4. Set environment variables in the Render dashboard:

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `APP_ENV` | Yes | `production` | Enables production safety checks (refuses startup without `APP_PASSWORD`). |
| `APP_PASSWORD` | Yes (prod) | — | Password gate protecting the entire site, static files, and all `/api/*` routes. |
| `LLM_API_KEY` | Yes (for generation) | — | Gemini (or OpenAI-compatible) API key. Never exposed to the browser. |
| `LLM_MODEL` | Yes (for generation) | `gemini-3.5-flash-lite` | Model name. |
| `DEMO_MODE` | No | `true` in prod | Shows `"Demo: uploads and progress may reset."` banner. |
| `MAX_UPLOAD_MB` | No | `10` in prod (`25` local) | Max PDF upload size in MB. |
| `MAX_GENERATIONS_PER_HOUR` | No | `20` in prod (`100` local) | Sliding 1-hour rate limit for question generation requests. |
| `SESSION_SECRET` | No | Ephemeral | Optional secret for signing session cookies across restarts. |

### Ephemeral Storage & Optional Demo Seed

Render's free web service resets disk storage on restart. On startup, if the SQLite database is empty and `sample/demo.pdf` exists, MedicoPrep automatically loads it along with optional pre-approved questions from `sample/demo_questions.json`.

Format for `sample/demo_questions.json`:

```json
[
  {
    "page_number": 1,
    "unit_index": 1,
    "question_type": "mcq",
    "question_text": "...",
    "options": ["A", "B", "C", "D"],
    "answer_text": "A",
    "supporting_quote": "Exact verbatim quote from page 1"
  }
]
```

## Health Check

- `GET /health` → `{"status": "ok"}` (unauthenticated, safe for Render health checks).
