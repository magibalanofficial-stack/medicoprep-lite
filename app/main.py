from __future__ import annotations

from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
import time
from typing import AsyncIterator

from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.responses import (
    FileResponse,
    HTMLResponse,
    JSONResponse,
    RedirectResponse,
    Response,
)
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.auth import (
    SESSION_COOKIE_NAME,
    SESSION_MAX_AGE_SECONDS,
    create_session_token,
    get_demo_mode,
    get_max_generations_per_hour,
    get_max_upload_mb,
    is_auth_enabled,
    is_production,
    is_public_path,
    render_login_html,
    validate_startup_security,
    verify_password,
    verify_session_token,
)
from app.config import ConfigError, get_config_status, load_llm_config
from app.seed import seed_demo_if_empty
from app.db import (
    delete_document,
    get_document,
    get_document_map,
    get_page_text,
    get_progress_summary,
    get_question,
    get_uploads_dir,
    grade_and_record_test,
    init_db,
    list_approved_questions_for_test,
    list_documents,
    list_questions,
    save_document,
    save_page_questions,
    update_question_review,
)
from app.pdf_utils import (
    MAX_PAGES,
    PDFExtractionError,
    extract_pdf_pages,
    find_quote_rects,
    render_pdf_page_png,
)
from app.question_gen import (
    QuestionGenerationError,
    generate_questions_for_page,
    is_quote_on_page,
    normalize_whitespace,
    test_llm_connection,
)


class QuestionReviewUpdate(BaseModel):
    review_status: str | None = None
    question_text: str | None = None
    options: list[str] | None = None
    answer_text: str | None = None
    supporting_quote: str | None = None
    reviewed_at: str | None = None
    is_undo: bool = False


class TestAnswerSubmission(BaseModel):
    question_id: int
    user_answer: str = ""


class TestSubmitPayload(BaseModel):
    document_id: int | None = None
    mode: str = "all"
    answers: list[TestAnswerSubmission]

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"

# Sliding 1-hour window of generation requests (counts each /generate call).
_generation_timestamps: deque[float] = deque()


def _enforce_generation_limit() -> None:
    limit = get_max_generations_per_hour()
    now = time.time()
    cutoff = now - 3600.0
    while _generation_timestamps and _generation_timestamps[0] < cutoff:
        _generation_timestamps.popleft()
    if len(_generation_timestamps) >= limit:
        raise HTTPException(
            status_code=429,
            detail=f"Generation limit reached ({limit} per hour). Please wait before generating again.",
        )
    _generation_timestamps.append(now)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    validate_startup_security()
    init_db()
    seed_demo_if_empty()
    yield


app = FastAPI(title="MedicoPrep Lite", lifespan=lifespan)


@app.middleware("http")
async def password_gate_middleware(request: Request, call_next):
    if not is_auth_enabled() or is_public_path(request.url.path):
        return await call_next(request)

    token = request.cookies.get(SESSION_COOKIE_NAME)
    if verify_session_token(token):
        return await call_next(request)

    path = request.url.path
    if path.startswith("/api/"):
        return JSONResponse(
            status_code=401,
            content={"detail": "Authentication required."},
        )
    if path.startswith("/static/"):
        return Response(status_code=401, content="Authentication required.")
    return RedirectResponse(url="/login", status_code=302)


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/health")
def root_health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/login", response_class=HTMLResponse)
def login_page() -> Response:
    if not is_auth_enabled():
        return RedirectResponse(url="/", status_code=302)
    return HTMLResponse(render_login_html())


@app.post("/login")
def login_submit(password: str = Form(default="")) -> Response:
    if not is_auth_enabled():
        return RedirectResponse(url="/", status_code=302)
    if not verify_password(password):
        return HTMLResponse(
            render_login_html("Incorrect password. Please try again."),
            status_code=401,
        )
    token = create_session_token()
    resp = RedirectResponse(url="/", status_code=302)
    resp.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=SESSION_MAX_AGE_SECONDS,
        httponly=True,
        samesite="lax",
        secure=is_production(),
    )
    return resp


@app.post("/logout")
def logout_submit() -> Response:
    resp = RedirectResponse(url="/login", status_code=302)
    resp.delete_cookie(key=SESSION_COOKIE_NAME)
    return resp


@app.get("/")
def serve_index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/config/status")
def api_config_status() -> dict[str, object]:
    status = get_config_status()
    status["demo_mode"] = get_demo_mode()
    status["auth_enabled"] = is_auth_enabled()
    status["max_upload_mb"] = get_max_upload_mb()
    status["max_generations_per_hour"] = get_max_generations_per_hour()
    return status


@app.post("/api/config/test")
def api_test_config() -> dict[str, object]:
    try:
        config = load_llm_config()
    except ConfigError as exc:
        return {"ok": False, "model": None, "message": str(exc)}
    return test_llm_connection(config)


@app.get("/api/documents")
def api_list_documents() -> dict[str, object]:
    return {"documents": list_documents(), "max_pages": MAX_PAGES}


@app.get("/api/documents/{doc_id}")
def api_get_document(doc_id: int) -> dict[str, object]:
    doc = get_document(doc_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    return doc


@app.get("/api/documents/{doc_id}/map")
def api_get_document_map(doc_id: int) -> dict[str, object]:
    book_map = get_document_map(doc_id)
    if book_map is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    return book_map


@app.post("/api/documents/{doc_id}/generate")
def api_generate_questions(
    doc_id: int,
    page_number: int | None = Query(default=None, ge=1),
) -> dict[str, object]:
    doc = get_document(doc_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")

    try:
        config = load_llm_config()
    except ConfigError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    _enforce_generation_limit()

    target_pages = doc["pages"]
    if page_number is not None:
        target_pages = [p for p in target_pages if p["page_number"] == page_number]
        if not target_pages:
            raise HTTPException(
                status_code=404,
                detail=f"Page {page_number} not found in document.",
            )

    pages_processed = 0
    pages_skipped_already_done = 0
    pages_skipped_no_text = 0
    questions_saved = 0
    questions_rejected = 0
    errors: list[str] = []
    failed_page: dict[str, object] | None = None

    for page in target_pages:
        pnum = page["page_number"]
        if page["questions_status"] in {"done", "skipped"}:
            if page["questions_status"] == "done":
                pages_skipped_already_done += 1
            else:
                pages_skipped_no_text += 1
            continue

        try:
            result = generate_questions_for_page(
                page_number=pnum,
                page_text=page["text_content"],
                config=config,
            )
        except QuestionGenerationError as exc:
            reason = str(exc)
            errors.append(f"Page {pnum}: {reason}")
            failed_page = {"page_number": pnum, "reason": reason}
            # Stop on API/rate-limit failure so already-completed pages stay saved
            # and the user can resume cleanly without hammering the API.
            break

        timestamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
        save_page_questions(
            doc_id=doc_id,
            page_number=pnum,
            status=result["status"],
            questions=result["questions"],
            rejected_count=result["rejected_count"],
            generated_at=timestamp,
            unit_count=result.get("unit_count", 0),
        )

        if result["status"] == "skipped":
            pages_skipped_no_text += 1
        else:
            pages_processed += 1
            questions_saved += len(result["questions"])
            questions_rejected += result["rejected_count"]

    updated_doc = get_document(doc_id)
    return {
        "document_id": doc_id,
        "pages_processed": pages_processed,
        "pages_skipped_already_done": pages_skipped_already_done,
        "pages_skipped_no_text": pages_skipped_no_text,
        "questions_saved": questions_saved,
        "questions_rejected": questions_rejected,
        "errors": errors,
        "failed_page": failed_page,
        "document": updated_doc,
    }


@app.post("/api/documents", status_code=201)
async def api_upload_document(file: UploadFile = File(...)) -> dict[str, object]:
    filename = Path(file.filename or "upload.pdf").name
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a .pdf file.")

    max_mb = get_max_upload_mb()
    pdf_bytes = await file.read()
    if len(pdf_bytes) > max_mb * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail=f"File is too large. Please upload a PDF under {max_mb} MB.",
        )

    try:
        pages = extract_pdf_pages(pdf_bytes)
    except PDFExtractionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    uploaded_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    saved_doc = save_document(filename=filename, uploaded_at=uploaded_at, pages=pages)
    # Persist the original PDF file so Review Desk & Exam Mode can render real pages
    # and compute exact PyMuPDF quote highlights.
    pdf_path = get_uploads_dir() / f"{saved_doc['id']}.pdf"
    pdf_path.write_bytes(pdf_bytes)
    return saved_doc


@app.get("/api/documents/{doc_id}/pages/{page_number}/image")
def api_get_page_image(doc_id: int, page_number: int) -> Response:
    pdf_path = get_uploads_dir() / f"{doc_id}.pdf"
    if not pdf_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Original PDF file is not stored for this document.",
        )
    try:
        png_bytes = render_pdf_page_png(pdf_path, page_number, dpi=144)
    except PDFExtractionError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return Response(content=png_bytes, media_type="image/png")


@app.get("/api/questions/{question_id}/highlight")
def api_get_question_highlight(question_id: int) -> dict[str, object]:
    question = get_question(question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Question not found.")

    doc_id = question["document_id"]
    pnum = question["page_number"]
    page_text = get_page_text(doc_id, pnum) or ""
    pdf_path = get_uploads_dir() / f"{doc_id}.pdf"
    if not pdf_path.is_file():
        return {
            "has_pdf": False,
            "found": False,
            "rects": [],
            "image_url": None,
            "page_text": page_text,
        }

    result = find_quote_rects(pdf_path, pnum, question["supporting_quote"])
    result["image_url"] = f"/api/documents/{doc_id}/pages/{pnum}/image"
    result["page_text"] = page_text
    return result


@app.delete("/api/documents/{doc_id}")
def api_delete_document(doc_id: int) -> dict[str, bool]:
    deleted = delete_document(doc_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Document not found.")
    return {"deleted": True}


@app.get("/api/questions")
def api_list_questions(
    document_id: int | None = Query(default=None, ge=1),
    page_number: int | None = Query(default=None, ge=1),
    status: str | None = Query(default=None),
) -> dict[str, object]:
    valid_statuses = {"pending", "approved", "rejected"}
    if status is not None and status not in valid_statuses:
        raise HTTPException(
            status_code=400,
            detail="status must be one of: pending, approved, rejected.",
        )

    all_matching_doc = list_questions(doc_id=document_id, review_status=None)
    available_pages = sorted({q["page_number"] for q in all_matching_doc})

    counts = {"pending": 0, "approved": 0, "rejected": 0}
    for q in all_matching_doc:
        if q["review_status"] in counts:
            counts[q["review_status"]] += 1

    filtered = all_matching_doc
    if page_number is not None:
        filtered = [q for q in filtered if q["page_number"] == page_number]
    if status is not None:
        filtered = [q for q in filtered if q["review_status"] == status]

    total_count = len(all_matching_doc)
    reviewed_count = counts["approved"] + counts["rejected"]
    return {
        "questions": filtered,
        "counts": counts,
        "pages": available_pages,
        "total_count": total_count,
        "reviewed_count": reviewed_count,
    }


@app.patch("/api/questions/{question_id}")
def api_update_question(
    question_id: int,
    payload: QuestionReviewUpdate,
) -> dict[str, object]:
    existing = get_question(question_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Question not found.")

    valid_statuses = {"pending", "approved", "rejected"}
    new_status = payload.review_status or existing["review_status"]
    if new_status not in valid_statuses:
        raise HTTPException(
            status_code=400,
            detail="review_status must be one of: pending, approved, rejected.",
        )

    new_text = (
        payload.question_text.strip()
        if payload.question_text is not None
        else existing["question_text"]
    )
    new_answer = (
        payload.answer_text.strip()
        if payload.answer_text is not None
        else existing["answer_text"]
    )
    if not new_text:
        raise HTTPException(status_code=400, detail="Question text cannot be empty.")
    if not new_answer:
        raise HTTPException(status_code=400, detail="Answer text cannot be empty.")

    new_quote = existing["supporting_quote"]
    if payload.supporting_quote is not None:
        candidate_quote = normalize_whitespace(payload.supporting_quote)
        if candidate_quote != normalize_whitespace(existing["supporting_quote"]):
            page_text = get_page_text(existing["document_id"], existing["page_number"]) or ""
            if not is_quote_on_page(candidate_quote, page_text):
                raise HTTPException(
                    status_code=400,
                    detail="Edited quote was not found verbatim on this page. Please copy an exact phrase from the page.",
                )
            new_quote = candidate_quote

    if existing["question_type"] == "mcq":
        raw_options = payload.options if payload.options is not None else existing["options"]
        new_options = [opt.strip() for opt in raw_options if opt.strip()]
        if len(new_options) < 2:
            raise HTTPException(
                status_code=400,
                detail="MCQ questions must have at least 2 non-empty options.",
            )
        if new_answer not in new_options:
            matched = next(
                (opt for opt in new_options if opt.lower() == new_answer.lower()),
                None,
            )
            if matched is None:
                raise HTTPException(
                    status_code=400,
                    detail="MCQ answer must match one of the options.",
                )
            new_answer = matched
    else:
        new_options = []

    if payload.is_undo:
        reviewed_at = payload.reviewed_at
    else:
        reviewed_at = datetime.now(timezone.utc).isoformat(timespec="seconds")

    updated = update_question_review(
        question_id=question_id,
        review_status=new_status,
        question_text=new_text,
        options=new_options,
        answer_text=new_answer,
        reviewed_at=reviewed_at,
        supporting_quote=new_quote,
    )
    assert updated is not None
    return updated


@app.get("/api/test/questions")
def api_get_test_questions(
    document_id: int | None = Query(default=None, ge=1),
    mode: str = Query(default="all"),
) -> dict[str, object]:
    """Only approved questions can appear in tests."""
    if mode not in {"all", "due"}:
        raise HTTPException(status_code=400, detail="mode must be 'all' or 'due'.")
    approved = list_approved_questions_for_test(doc_id=document_id, mode=mode)
    return {"questions": approved, "count": len(approved), "mode": mode}


@app.post("/api/test/submit")
def api_submit_test(payload: TestSubmitPayload) -> dict[str, object]:
    if payload.mode not in {"all", "due"}:
        raise HTTPException(status_code=400, detail="mode must be 'all' or 'due'.")
    if not payload.answers:
        raise HTTPException(status_code=400, detail="Please submit at least one answer.")
    try:
        return grade_and_record_test(
            answers=[item.model_dump() for item in payload.answers],
            doc_id=payload.document_id,
            mode=payload.mode,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/progress")
def api_get_progress(
    document_id: int | None = Query(default=None, ge=1),
) -> dict[str, object]:
    return get_progress_summary(doc_id=document_id)
