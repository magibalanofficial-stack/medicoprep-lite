from __future__ import annotations

from datetime import datetime, timezone
import json
import logging
from pathlib import Path

from app.db import (
    get_uploads_dir,
    list_documents,
    save_document,
    save_page_questions,
    update_question_review,
)
from app.pdf_utils import extract_pdf_pages
from app.question_gen import split_into_knowledge_units

logger = logging.getLogger("medicoprep.seed")

BASE_DIR = Path(__file__).resolve().parent.parent
SAMPLE_DIR = BASE_DIR / "sample"
SAMPLE_PDF_PATH = SAMPLE_DIR / "demo.pdf"
SAMPLE_QUESTIONS_PATH = SAMPLE_DIR / "demo_questions.json"


def seed_demo_if_empty() -> bool:
    """Load sample/demo.pdf and optional approved questions on startup if DB is empty.

    Returns True if a sample document was loaded, False otherwise.
    Never invents or inserts fake data when sample/demo.pdf is absent.
    """
    if list_documents():
        return False

    if not SAMPLE_PDF_PATH.is_file():
        logger.info("No sample/demo.pdf found; starting with empty database.")
        return False

    pdf_bytes = SAMPLE_PDF_PATH.read_bytes()
    pages = extract_pdf_pages(pdf_bytes)
    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")

    doc = save_document(
        filename=SAMPLE_PDF_PATH.name,
        uploaded_at=now_iso,
        pages=pages,
    )
    (get_uploads_dir() / f"{doc['id']}.pdf").write_bytes(pdf_bytes)

    if SAMPLE_QUESTIONS_PATH.is_file():
        raw_items = json.loads(SAMPLE_QUESTIONS_PATH.read_text(encoding="utf-8"))
        if isinstance(raw_items, list):
            by_page: dict[int, list[dict[str, object]]] = {}
            for item in raw_items:
                pnum = int(item["page_number"])
                by_page.setdefault(pnum, []).append(
                    {
                        "unit_index": int(item.get("unit_index", 1)),
                        "question_type": str(item["question_type"]),
                        "question_text": str(item["question_text"]),
                        "options": list(item.get("options", [])),
                        "answer_text": str(item["answer_text"]),
                        "supporting_quote": str(item["supporting_quote"]),
                    }
                )

            page_text_map = {p["page_number"]: p["text_content"] for p in pages}
            for pnum, q_list in by_page.items():
                unit_count = len(split_into_knowledge_units(page_text_map.get(pnum, "")))
                save_page_questions(
                    doc_id=doc["id"],
                    page_number=pnum,
                    status="done",
                    questions=q_list,
                    rejected_count=0,
                    generated_at=now_iso,
                    unit_count=unit_count,
                )

            # Mark provided sample questions as approved
            from app.db import list_questions

            for q in list_questions(doc_id=doc["id"]):
                update_question_review(
                    question_id=q["id"],
                    review_status="approved",
                    question_text=q["question_text"],
                    options=q["options"],
                    answer_text=q["answer_text"],
                    reviewed_at=now_iso,
                )

    logger.info("Loaded sample/demo.pdf into empty database (doc_id=%s).", doc["id"])
    return True
