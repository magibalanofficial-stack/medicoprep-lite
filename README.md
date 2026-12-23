# MedicoPrep Lite (Steps 1–2)

Local single-user web app to upload a text-based PDF (max 20 pages), extract text page by page with PyMuPDF, flag pages with little/no text or embedded images as **needs manual check**, and generate quote-verified MCQs or fill-in-the-blank questions stored in SQLite.

## Configure `.env`

Copy `.env.example` to `.env` in `m:\WORKS\kkmed\` and fill in your API key and model name:

```powershell
Copy-Item .env.example .env
```

```env
LLM_API_KEY=your_api_key_here
LLM_MODEL=gemini-2.5-flash
```

Optional overrides: `LLM_BASE_URL` (any OpenAI-compatible endpoint; auto-defaults to Gemini's OpenAI-compatible endpoint when `LLM_MODEL` starts with `gemini`), `LLM_DELAY_SECONDS`, `LLM_MAX_RETRIES`.

## Run Commands (Windows PowerShell)

```powershell
cd m:\WORKS\kkmed
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Then open: `http://127.0.0.1:8000`

### If setting up the virtual environment fresh

```powershell
cd m:\WORKS\kkmed
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```
