from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BASE_DIR / ".env"

DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1"
DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai"


class ConfigError(ValueError):
    """Raised when required .env settings are missing or invalid."""


@dataclass(frozen=True)
class LLMConfig:
    api_key: str
    model: str
    base_url: str
    delay_seconds: float = 0.5
    max_retries: int = 4


def _read_dotenv_file(path: Path | None = None) -> dict[str, str]:
    target = path if path is not None else ENV_PATH
    values: dict[str, str] = {}
    if not target.is_file():
        return values

    for raw_line in target.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if (
            len(value) >= 2
            and value[0] == value[-1]
            and value[0] in {"'", '"'}
        ):
            value = value[1:-1]
        if key:
            values[key] = value
    return values


def _get_setting(env_map: dict[str, str], *keys: str) -> str:
    for key in keys:
        value = os.environ.get(key)
        if value is not None and value.strip():
            return value.strip()
        file_value = env_map.get(key)
        if file_value is not None and file_value.strip():
            return file_value.strip()
    return ""


def load_llm_config() -> LLMConfig:
    env_map = _read_dotenv_file()

    api_key = _get_setting(env_map, "LLM_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY")
    model = _get_setting(env_map, "LLM_MODEL", "GEMINI_MODEL", "OPENAI_MODEL")
    base_url = _get_setting(env_map, "LLM_BASE_URL")
    delay_raw = _get_setting(env_map, "LLM_DELAY_SECONDS")
    retries_raw = _get_setting(env_map, "LLM_MAX_RETRIES")

    missing: list[str] = []
    if not api_key:
        missing.append("LLM_API_KEY")
    if not model:
        missing.append("LLM_MODEL")
    if missing:
        raise ConfigError(
            f"Missing {', '.join(missing)} in {ENV_PATH}. "
            "Copy .env.example to .env and fill in your API key and model name."
        )

    if not base_url:
        if model.lower().startswith("gemini") or _get_setting(env_map, "GEMINI_API_KEY"):
            base_url = DEFAULT_GEMINI_BASE_URL
        else:
            base_url = DEFAULT_OPENAI_BASE_URL

    try:
        delay_seconds = max(0.0, float(delay_raw)) if delay_raw else 0.5
    except ValueError:
        delay_seconds = 0.5

    try:
        max_retries = max(1, min(8, int(retries_raw))) if retries_raw else 4
    except ValueError:
        max_retries = 4

    return LLMConfig(
        api_key=api_key,
        model=model,
        base_url=base_url.rstrip("/"),
        delay_seconds=delay_seconds,
        max_retries=max_retries,
    )


def get_config_status() -> dict[str, object]:
    """Return non-sensitive config status for the UI."""
    try:
        cfg = load_llm_config()
    except ConfigError as exc:
        return {"configured": False, "model": None, "message": str(exc)}
    return {"configured": True, "model": cfg.model, "message": "Ready"}
