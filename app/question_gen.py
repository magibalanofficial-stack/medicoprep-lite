from __future__ import annotations

import json
import random
import re
import time
import urllib.error
import urllib.request
from typing import Any, Callable

from app.config import LLMConfig

MIN_PAGE_TEXT_FOR_GEN = 40
MIN_UNIT_CHARS = 40
MAX_UNIT_CHARS = 650
MIN_QUOTE_CHARS = 12


class QuestionGenerationError(RuntimeError):
    """Raised when the LLM call fails after retries or returns unusable output."""


def normalize_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def split_into_knowledge_units(page_text: str) -> list[str]:
    """Split a single page's text into small, self-contained knowledge units."""
    cleaned = page_text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(normalize_whitespace(cleaned)) < MIN_PAGE_TEXT_FOR_GEN:
        return []

    raw_paragraphs = [
        normalize_whitespace(part)
        for part in re.split(r"\n\s*\n+", cleaned)
        if normalize_whitespace(part)
    ]

    units: list[str] = []
    for para in raw_paragraphs:
        if len(para) <= MAX_UNIT_CHARS:
            if len(para) >= MIN_UNIT_CHARS:
                units.append(para)
            continue

        # Split longer paragraphs on sentence boundaries into small units.
        sentences = re.split(r"(?<=[.!?])\s+", para)
        buffer = ""
        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                continue
            candidate = f"{buffer} {sentence}".strip() if buffer else sentence
            if len(candidate) <= MAX_UNIT_CHARS:
                buffer = candidate
            else:
                if len(buffer) >= MIN_UNIT_CHARS:
                    units.append(buffer)
                buffer = sentence
        if len(buffer) >= MIN_UNIT_CHARS:
            units.append(buffer)

    # Fallback: if paragraph splitting produced nothing (e.g. tight bullet list),
    # split the normalized page text into chunks of ~MAX_UNIT_CHARS on word boundaries.
    if not units:
        words = normalize_whitespace(cleaned).split(" ")
        chunk = ""
        for word in words:
            candidate = f"{chunk} {word}".strip() if chunk else word
            if len(candidate) <= MAX_UNIT_CHARS:
                chunk = candidate
            else:
                if len(chunk) >= MIN_UNIT_CHARS:
                    units.append(chunk)
                chunk = word
        if len(chunk) >= MIN_UNIT_CHARS:
            units.append(chunk)

    return units


def is_quote_on_page(supporting_quote: str, page_text: str) -> bool:
    """Return True only if supporting_quote appears verbatim on page_text."""
    norm_quote = normalize_whitespace(supporting_quote)
    if len(norm_quote) < MIN_QUOTE_CHARS:
        return False
    norm_page = normalize_whitespace(page_text)
    return norm_quote in norm_page


def validate_generated_question(
    raw_item: dict[str, Any],
    page_text: str,
) -> tuple[dict[str, Any] | None, str | None]:
    """Validate structure and exact-quote grounding. Returns (clean_item, reject_reason)."""
    q_type = str(raw_item.get("question_type", "")).strip().lower()
    if q_type not in {"mcq", "fill_in_blank"}:
        return None, f"Invalid question_type: {q_type!r}"

    question_text = str(raw_item.get("question", "")).strip()
    answer_text = str(raw_item.get("answer", "")).strip()
    supporting_quote = str(raw_item.get("supporting_quote", "")).strip()

    if not question_text or not answer_text:
        return None, "Missing question or answer text."

    if not is_quote_on_page(supporting_quote, page_text):
        return None, "Supporting quote was not found verbatim on the page."

    raw_options = raw_item.get("options", [])
    options: list[str] = []
    if q_type == "mcq":
        if not isinstance(raw_options, list):
            return None, "MCQ options must be a list."
        options = [str(opt).strip() for opt in raw_options if str(opt).strip()]
        if len(options) < 2:
            return None, "MCQ must have at least 2 options."
        if answer_text not in options:
            # Allow case-insensitive match to canonical option string.
            matched = next(
                (opt for opt in options if opt.lower() == answer_text.lower()),
                None,
            )
            if matched is None:
                return None, "MCQ answer does not match any listed option."
            answer_text = matched
    else:
        options = []

    return (
        {
            "question_type": q_type,
            "question_text": question_text,
            "options": options,
            "answer_text": answer_text,
            "supporting_quote": normalize_whitespace(supporting_quote),
        },
        None,
    )


def _extract_json_object(content: str) -> dict[str, Any]:
    text = content.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, flags=re.DOTALL)
        if not match:
            raise QuestionGenerationError("Model response did not contain valid JSON.")
        parsed = json.loads(match.group(0))
    if not isinstance(parsed, dict):
        raise QuestionGenerationError("Model response JSON must be an object.")
    return parsed


def _parse_retry_after(header_value: str | None) -> float | None:
    if not header_value:
        return None
    try:
        return max(1.0, min(60.0, float(header_value.strip())))
    except ValueError:
        return None


def call_llm_for_unit(
    config: LLMConfig,
    unit_text: str,
    page_number: int,
    unit_index: int,
) -> dict[str, Any]:
    """Call an OpenAI-compatible chat completions endpoint with rate-limit backoff."""
    preferred_type = "mcq" if unit_index % 2 == 1 else "fill_in_blank"
    system_prompt = (
        "You are a strict medical study question generator. "
        "Generate exactly ONE question using ONLY the provided text excerpt from a single PDF page. "
        "Do NOT use outside knowledge, do NOT extrapolate, and do NOT invent facts. "
        "Return a single JSON object with these exact keys:\n"
        '- "question_type": "mcq" or "fill_in_blank"\n'
        '- "question": the question text (for fill_in_blank, include "____")\n'
        '- "options": array of 4 concise option strings for mcq, or [] for fill_in_blank\n'
        '- "answer": exact answer string (must exactly match one item in options for mcq)\n'
        '- "supporting_quote": an EXACT verbatim substring copied word-for-word from the excerpt that proves the answer (at least 12 characters)'
    )
    user_prompt = (
        f"Page {page_number}, unit {unit_index}. Preferred type: {preferred_type}.\n\n"
        f"EXCERPT:\n\"\"\"\n{unit_text}\n\"\"\""
    )

    payload = {
        "model": config.model,
        "temperature": 0.2,
        "max_tokens": 2048,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }

    url = f"{config.base_url}/chat/completions"
    body = json.dumps(payload).encode("utf-8")
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {config.api_key}",
    }

    last_error = ""
    for attempt in range(config.max_retries + 1):
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                raw_resp = resp.read().decode("utf-8")
            data = json.loads(raw_resp)
            choice = data["choices"][0]
            if choice.get("finish_reason") == "length":
                raise QuestionGenerationError(
                    "Model output was cut off before finishing JSON (finish_reason=length)."
                )
            content = choice["message"]["content"]
            return _extract_json_object(content)
        except urllib.error.HTTPError as exc:
            error_body = ""
            try:
                error_body = exc.read().decode("utf-8", errors="replace")[:400]
            except Exception:
                pass
            last_error = f"HTTP {exc.code}: {error_body or exc.reason}"

            if exc.code in {429, 500, 502, 503, 504} and attempt < config.max_retries:
                retry_after = _parse_retry_after(exc.headers.get("Retry-After"))
                wait_s = (
                    retry_after
                    if retry_after is not None
                    else min(60.0, (2 ** attempt) * 2.0 + random.uniform(0.0, 0.75))
                )
                time.sleep(wait_s)
                continue
            raise QuestionGenerationError(f"LLM API request failed ({last_error})") from exc
        except (urllib.error.URLError, TimeoutError) as exc:
            last_error = str(exc)
            if attempt < config.max_retries:
                wait_s = min(60.0, (2 ** attempt) * 2.0 + random.uniform(0.0, 0.75))
                time.sleep(wait_s)
                continue
            raise QuestionGenerationError(f"LLM network error ({last_error})") from exc
        except (KeyError, IndexError, json.JSONDecodeError) as exc:
            raise QuestionGenerationError(f"Unexpected LLM response format: {exc}") from exc

    raise QuestionGenerationError(f"LLM request failed after retries: {last_error}")


def test_llm_connection(config: LLMConfig) -> dict[str, object]:
    """Make one tiny API call to verify the configured key and model.

    Uses max_tokens=256 so models that think before answering are not cut off,
    and treats any valid HTTP 200 JSON response as success. Never exposes the key.
    """
    payload = {
        "model": config.model,
        "temperature": 0,
        "max_tokens": 256,
        "messages": [
            {"role": "user", "content": "Reply with OK"},
        ],
    }
    url = f"{config.base_url}/chat/completions"
    body = json.dumps(payload).encode("utf-8")
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {config.api_key}",
    }
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")

    def _scrub(msg: str) -> str:
        if config.api_key and config.api_key in msg:
            return msg.replace(config.api_key, "[REDACTED]")
        return msg

    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            status_code = resp.status
            raw_resp = resp.read().decode("utf-8")
        if status_code != 200:
            return {
                "ok": False,
                "model": config.model,
                "message": f"Unexpected HTTP {status_code}.",
            }
        reply = ""
        try:
            data = json.loads(raw_resp)
            choices = data.get("choices") or []
            if choices:
                reply = str((choices[0].get("message") or {}).get("content") or "").strip()
        except Exception:
            pass
        detail = f"Response: {reply[:40]}" if reply else "Valid HTTP 200 received"
        return {
            "ok": True,
            "model": config.model,
            "message": f"Connected to {config.model}. {detail}",
        }
    except urllib.error.HTTPError as exc:
        error_body = ""
        try:
            error_body = exc.read().decode("utf-8", errors="replace")[:400]
        except Exception:
            pass
        detail = _scrub(error_body or str(exc.reason))
        return {
            "ok": False,
            "model": config.model,
            "message": f"HTTP {exc.code}: {detail}",
        }
    except (urllib.error.URLError, TimeoutError) as exc:
        return {
            "ok": False,
            "model": config.model,
            "message": f"Network error: {_scrub(str(exc))}",
        }
    except Exception as exc:
        return {
            "ok": False,
            "model": config.model,
            "message": f"Unexpected response: {_scrub(str(exc))}",
        }


def generate_questions_for_page(
    page_number: int,
    page_text: str,
    config: LLMConfig,
    llm_caller: Callable[[LLMConfig, str, int, int], dict[str, Any]] = call_llm_for_unit,
) -> dict[str, Any]:
    """Generate and quote-verify questions for every knowledge unit on one page."""
    units = split_into_knowledge_units(page_text)
    if not units:
        return {
            "status": "skipped",
            "questions": [],
            "rejected_count": 0,
            "rejection_reasons": [],
            "unit_count": 0,
        }

    accepted: list[dict[str, Any]] = []
    rejection_reasons: list[str] = []

    for idx, unit_text in enumerate(units, start=1):
        if idx > 1 and config.delay_seconds > 0:
            time.sleep(config.delay_seconds)

        raw_item = llm_caller(config, unit_text, page_number, idx)
        valid_item, reject_reason = validate_generated_question(raw_item, page_text)
        if valid_item is None:
            rejection_reasons.append(f"Unit {idx}: {reject_reason}")
            continue

        valid_item["page_number"] = page_number
        valid_item["unit_index"] = idx
        accepted.append(valid_item)

    return {
        "status": "done",
        "questions": accepted,
        "rejected_count": len(rejection_reasons),
        "rejection_reasons": rejection_reasons,
        "unit_count": len(units),
    }
