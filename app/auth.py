from __future__ import annotations

import hashlib
import hmac
import html
import os
import secrets
import time
from typing import Any

SESSION_COOKIE_NAME = "medicoprep_session"
SESSION_MAX_AGE_SECONDS = 7 * 24 * 3600  # 7 days

# Ephemeral per-process fallback key combined with APP_PASSWORD so changing
# APP_PASSWORD invalidates existing sessions immediately.
_PROCESS_SALT = secrets.token_hex(16)


def is_production() -> bool:
    return (
        os.environ.get("RENDER", "").lower() in {"1", "true", "yes"}
        or os.environ.get("APP_ENV", "").lower() == "production"
        or os.environ.get("ENVIRONMENT", "").lower() == "production"
    )


def get_app_password() -> str:
    return os.environ.get("APP_PASSWORD", "").strip()


def is_auth_enabled() -> bool:
    return bool(get_app_password())


def validate_startup_security() -> None:
    """Warn if running in production without APP_PASSWORD, but allow startup."""
    if is_production() and not get_app_password():
        import logging

        logging.getLogger("medicoprep.auth").warning(
            "APP_PASSWORD is not set; starting without a password gate."
        )


def _signing_key() -> bytes:
    secret = os.environ.get("SESSION_SECRET", "").strip()
    pw = get_app_password()
    material = f"{pw}:{secret or _PROCESS_SALT}".encode("utf-8")
    return hashlib.sha256(material).digest()


def verify_password(candidate: str) -> bool:
    expected = get_app_password()
    if not expected:
        return True
    return hmac.compare_digest(candidate.encode("utf-8"), expected.encode("utf-8"))


def create_session_token(now_ts: int | None = None) -> str:
    issued_at = str(now_ts if now_ts is not None else int(time.time()))
    nonce = secrets.token_hex(8)
    payload = f"{issued_at}.{nonce}"
    sig = hmac.new(_signing_key(), payload.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{payload}.{sig}"


def verify_session_token(token: str | None, now_ts: int | None = None) -> bool:
    if not token:
        return False
    parts = token.split(".")
    if len(parts) != 3:
        return False
    issued_raw, nonce, sig = parts
    if not issued_raw.isdigit() or not nonce or not sig:
        return False

    issued_at = int(issued_raw)
    current = now_ts if now_ts is not None else int(time.time())
    if issued_at > current + 60 or (current - issued_at) > SESSION_MAX_AGE_SECONDS:
        return False

    payload = f"{issued_raw}.{nonce}"
    expected_sig = hmac.new(
        _signing_key(), payload.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(sig, expected_sig)


def render_login_html(error_message: str = "") -> str:
    error_block = (
        f'<p class="error" role="alert">{html.escape(error_message)}</p>'
        if error_message
        else ""
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sign in — MedicoPrep Study Atlas</title>
  <style>
    :root {{
      --bg: #F6F2EA; --surface: #FCF9F4; --border: #D5CCBC;
      --ink: #1B2124; --muted: #555E63; --accent: #0E5A54;
      --accent-hover: #0A4641; --accent-ink: #FCF9F4;
      --danger: #9B2C2C; --danger-bg: #F8ECEA; --danger-border: #DEC0BC;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0; min-height: 100vh; display: flex; align-items: center;
      justify-content: center; padding: 20px; background: var(--bg);
      color: var(--ink); font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    }}
    .panel {{
      width: 100%; max-width: 400px; background: var(--surface);
      border: 1px solid var(--border); border-radius: 6px; padding: 32px 28px;
    }}
    .monogram {{
      display: inline-flex; align-items: center; justify-content: center;
      width: 40px; height: 40px; border: 1.5px solid var(--ink);
      border-radius: 4px; font-family: Georgia, serif; font-weight: 700;
      font-size: 1.25rem; margin-bottom: 14px;
    }}
    h1 {{
      margin: 0 0 6px; font-family: Georgia, serif; font-size: 1.65rem;
      font-weight: 600;
    }}
    .sub {{ margin: 0 0 22px; font-size: 0.9rem; color: var(--muted); }}
    label {{ display: block; font-size: 0.85rem; font-weight: 600; margin-bottom: 6px; }}
    input[type="password"] {{
      width: 100%; min-height: 44px; padding: 0 12px; font-size: 0.95rem;
      border: 1px solid var(--border); border-radius: 4px; background: var(--bg);
      color: var(--ink); margin-bottom: 14px;
    }}
    input[type="password"]:focus {{
      outline: 2px solid var(--accent); outline-offset: 2px;
    }}
    button {{
      width: 100%; min-height: 46px; border: 0; border-radius: 6px;
      background: var(--accent); color: var(--accent-ink);
      font-size: 0.95rem; font-weight: 600; cursor: pointer;
    }}
    button:hover {{ background: var(--accent-hover); }}
    .error {{
      margin: 0 0 14px; padding: 9px 12px; border-radius: 4px;
      background: var(--danger-bg); border: 1px solid var(--danger-border);
      color: var(--danger); font-size: 0.86rem;
    }}
    .note {{
      margin: 18px 0 0; font-size: 0.78rem; color: var(--muted);
      border-top: 1px solid var(--border); padding-top: 12px;
    }}
  </style>
</head>
<body>
  <main class="panel">
    <div class="monogram" aria-hidden="true">M</div>
    <h1>MedicoPrep Study Atlas</h1>
    <p class="sub">Enter the app password to continue.</p>
    {error_block}
    <form method="post" action="/login">
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required autofocus />
      <button type="submit">Unlock</button>
    </form>
    <p class="note">Demo: uploads and progress may reset.</p>
  </main>
</body>
</html>"""


def is_public_path(path: str) -> bool:
    return path in {"/health", "/login", "/logout"}


def get_demo_mode() -> bool:
    env_val = os.environ.get("DEMO_MODE", "").strip().lower()
    if env_val in {"1", "true", "yes"}:
        return True
    if env_val in {"0", "false", "no"}:
        return False
    return is_production()


def get_max_upload_mb() -> int:
    raw = os.environ.get("MAX_UPLOAD_MB", "").strip()
    if raw:
        try:
            return max(1, min(50, int(raw)))
        except ValueError:
            pass
    return 10 if is_production() else 25


def get_max_generations_per_hour() -> int:
    raw = os.environ.get("MAX_GENERATIONS_PER_HOUR", "").strip()
    if raw:
        try:
            return max(1, min(500, int(raw)))
        except ValueError:
            pass
    return 20 if is_production() else 100
