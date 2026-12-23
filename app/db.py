from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
import json
import os
import re
import sqlite3
from pathlib import Path
from typing import Any, Iterator

REVISION_LADDER_DAYS = (1, 3, 7, 14, 30)

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = Path(os.environ["MEDICOPREP_DB_PATH"]) if os.environ.get("MEDICOPREP_DB_PATH") else DATA_DIR / "medicoprep.db"


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_page_columns(conn: sqlite3.Connection) -> None:
    existing = {
        row["name"]
        for row in conn.execute("PRAGMA table_info(pages);").fetchall()
    }
    if "questions_status" not in existing:
        conn.execute(
            "ALTER TABLE pages ADD COLUMN questions_status TEXT NOT NULL DEFAULT 'pending';"
        )
    if "questions_generated_at" not in existing:
        conn.execute(
            "ALTER TABLE pages ADD COLUMN questions_generated_at TEXT;"
        )
    if "rejected_count" not in existing:
        conn.execute(
            "ALTER TABLE pages ADD COLUMN rejected_count INTEGER NOT NULL DEFAULT 0;"
        )
    if "unit_count" not in existing:
        conn.execute(
            "ALTER TABLE pages ADD COLUMN unit_count INTEGER NOT NULL DEFAULT 0;"
        )


def _ensure_question_columns(conn: sqlite3.Connection) -> None:
    existing = {
        row["name"]
        for row in conn.execute("PRAGMA table_info(questions);").fetchall()
    }
    if "review_status" not in existing:
        conn.execute(
            "ALTER TABLE questions ADD COLUMN review_status TEXT NOT NULL DEFAULT 'pending';"
        )
    if "reviewed_at" not in existing:
        conn.execute("ALTER TABLE questions ADD COLUMN reviewed_at TEXT;")


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                page_count INTEGER NOT NULL,
                flagged_count INTEGER NOT NULL,
                uploaded_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id INTEGER NOT NULL,
                page_number INTEGER NOT NULL,
                text_content TEXT NOT NULL,
                char_count INTEGER NOT NULL,
                word_count INTEGER NOT NULL,
                image_count INTEGER NOT NULL,
                needs_manual_check INTEGER NOT NULL,
                flag_reasons TEXT NOT NULL,
                questions_status TEXT NOT NULL DEFAULT 'pending',
                questions_generated_at TEXT,
                rejected_count INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE,
                UNIQUE (document_id, page_number)
            );

            CREATE TABLE IF NOT EXISTS questions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id INTEGER NOT NULL,
                page_number INTEGER NOT NULL,
                unit_index INTEGER NOT NULL,
                question_type TEXT NOT NULL,
                question_text TEXT NOT NULL,
                options_json TEXT NOT NULL,
                answer_text TEXT NOT NULL,
                supporting_quote TEXT NOT NULL,
                review_status TEXT NOT NULL DEFAULT 'pending',
                reviewed_at TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_questions_doc_page
                ON questions (document_id, page_number);
            """
        )
        _ensure_page_columns(conn)
        _ensure_question_columns(conn)
        conn.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_questions_review_status
                ON questions (document_id, review_status);
            """
        )
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS revision_state (
                question_id INTEGER PRIMARY KEY,
                interval_days INTEGER NOT NULL,
                next_due_at TEXT NOT NULL,
                last_result INTEGER NOT NULL,
                last_reviewed_at TEXT NOT NULL,
                FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS test_attempts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id INTEGER,
                mode TEXT NOT NULL,
                total_questions INTEGER NOT NULL,
                correct_count INTEGER NOT NULL,
                attempted_count INTEGER NOT NULL,
                submitted_at TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS test_answers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                attempt_id INTEGER NOT NULL,
                question_id INTEGER NOT NULL,
                user_answer TEXT NOT NULL,
                correct_answer TEXT NOT NULL,
                is_correct INTEGER NOT NULL,
                interval_days INTEGER NOT NULL,
                next_due_at TEXT NOT NULL,
                FOREIGN KEY (attempt_id) REFERENCES test_attempts (id) ON DELETE CASCADE,
                FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
            );
            """
        )


def save_document(
    filename: str,
    uploaded_at: str,
    pages: list[dict[str, Any]],
) -> dict[str, Any]:
    page_count = len(pages)
    flagged_count = sum(1 for p in pages if p["needs_manual_check"])

    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO documents (filename, page_count, flagged_count, uploaded_at)
            VALUES (?, ?, ?, ?)
            """,
            (filename, page_count, flagged_count, uploaded_at),
        )
        doc_id = cursor.lastrowid

        conn.executemany(
            """
            INSERT INTO pages (
                document_id,
                page_number,
                text_content,
                char_count,
                word_count,
                image_count,
                needs_manual_check,
                flag_reasons
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    doc_id,
                    p["page_number"],
                    p["text_content"],
                    p["char_count"],
                    p["word_count"],
                    p["image_count"],
                    1 if p["needs_manual_check"] else 0,
                    json.dumps(p["flag_reasons"]),
                )
                for p in pages
            ],
        )

    assert doc_id is not None
    return get_document(doc_id)  # type: ignore[return-value]


def list_documents() -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT
                d.id,
                d.filename,
                d.page_count,
                d.flagged_count,
                d.uploaded_at,
                (
                    SELECT COUNT(*)
                    FROM pages p
                    WHERE p.document_id = d.id AND p.questions_status = 'done'
                ) AS generated_pages_count,
                (
                    SELECT COUNT(*)
                    FROM questions q
                    WHERE q.document_id = d.id
                ) AS question_count,
                (
                    SELECT COUNT(*)
                    FROM questions q
                    WHERE q.document_id = d.id AND q.review_status = 'approved'
                ) AS approved_count
            FROM documents d
            ORDER BY d.id DESC
            """
        ).fetchall()
    return [dict(row) for row in rows]


def get_document(doc_id: int) -> dict[str, Any] | None:
    with get_connection() as conn:
        doc_row = conn.execute(
            """
            SELECT id, filename, page_count, flagged_count, uploaded_at
            FROM documents
            WHERE id = ?
            """,
            (doc_id,),
        ).fetchone()
        if doc_row is None:
            return None

        page_rows = conn.execute(
            """
            SELECT
                page_number,
                text_content,
                char_count,
                word_count,
                image_count,
                needs_manual_check,
                flag_reasons,
                questions_status,
                questions_generated_at,
                rejected_count
            FROM pages
            WHERE document_id = ?
            ORDER BY page_number ASC
            """,
            (doc_id,),
        ).fetchall()

        question_rows = conn.execute(
            """
            SELECT
                id,
                page_number,
                unit_index,
                question_type,
                question_text,
                options_json,
                answer_text,
                supporting_quote,
                review_status,
                reviewed_at,
                created_at
            FROM questions
            WHERE document_id = ?
            ORDER BY page_number ASC, unit_index ASC, id ASC
            """,
            (doc_id,),
        ).fetchall()

    questions_by_page: dict[int, list[dict[str, Any]]] = {}
    approved_count = 0
    pending_review_count = 0
    rejected_review_count = 0

    for q in question_rows:
        pnum = q["page_number"]
        r_status = q["review_status"]
        if r_status == "approved":
            approved_count += 1
        elif r_status == "rejected":
            rejected_review_count += 1
        else:
            pending_review_count += 1

        questions_by_page.setdefault(pnum, []).append(
            {
                "id": q["id"],
                "document_id": doc_id,
                "page_number": pnum,
                "unit_index": q["unit_index"],
                "question_type": q["question_type"],
                "question_text": q["question_text"],
                "options": json.loads(q["options_json"]),
                "answer_text": q["answer_text"],
                "supporting_quote": q["supporting_quote"],
                "review_status": r_status,
                "reviewed_at": q["reviewed_at"],
                "created_at": q["created_at"],
            }
        )

    pages: list[dict[str, Any]] = []
    generated_pages_count = 0
    total_questions = 0
    total_rejected = 0

    for row in page_rows:
        pnum = row["page_number"]
        p_questions = questions_by_page.get(pnum, [])
        status = row["questions_status"]
        if status == "done":
            generated_pages_count += 1
        total_questions += len(p_questions)
        total_rejected += row["rejected_count"]

        pages.append(
            {
                "page_number": pnum,
                "text_content": row["text_content"],
                "char_count": row["char_count"],
                "word_count": row["word_count"],
                "image_count": row["image_count"],
                "needs_manual_check": bool(row["needs_manual_check"]),
                "flag_reasons": json.loads(row["flag_reasons"]),
                "questions_status": status,
                "questions_generated_at": row["questions_generated_at"],
                "rejected_count": row["rejected_count"],
                "questions": p_questions,
            }
        )

    doc = dict(doc_row)
    doc["generated_pages_count"] = generated_pages_count
    doc["question_count"] = total_questions
    doc["rejected_count"] = total_rejected
    doc["approved_count"] = approved_count
    doc["pending_review_count"] = pending_review_count
    doc["rejected_review_count"] = rejected_review_count
    doc["pages"] = pages
    return doc


def _row_to_question(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "document_id": row["document_id"],
        "filename": row["filename"] if "filename" in row.keys() else None,
        "page_number": row["page_number"],
        "unit_index": row["unit_index"],
        "question_type": row["question_type"],
        "question_text": row["question_text"],
        "options": json.loads(row["options_json"]),
        "answer_text": row["answer_text"],
        "supporting_quote": row["supporting_quote"],
        "review_status": row["review_status"],
        "reviewed_at": row["reviewed_at"],
        "created_at": row["created_at"],
    }


def get_uploads_dir() -> Path:
    uploads = DB_PATH.parent / "uploads"
    uploads.mkdir(parents=True, exist_ok=True)
    return uploads


def get_page_text(doc_id: int, page_number: int) -> str | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT text_content FROM pages WHERE document_id = ? AND page_number = ?",
            (doc_id, page_number),
        ).fetchone()
    return str(row["text_content"]) if row is not None else None


def list_questions(
    doc_id: int | None = None,
    review_status: str | None = None,
    page_number: int | None = None,
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []
    if doc_id is not None:
        clauses.append("q.document_id = ?")
        params.append(doc_id)
    if review_status is not None:
        clauses.append("q.review_status = ?")
        params.append(review_status)
    if page_number is not None:
        clauses.append("q.page_number = ?")
        params.append(page_number)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        rows = conn.execute(
            f"""
            SELECT
                q.id,
                q.document_id,
                d.filename,
                q.page_number,
                q.unit_index,
                q.question_type,
                q.question_text,
                q.options_json,
                q.answer_text,
                q.supporting_quote,
                q.review_status,
                q.reviewed_at,
                q.created_at
            FROM questions q
            JOIN documents d ON d.id = q.document_id
            {where_sql}
            ORDER BY q.document_id DESC, q.page_number ASC, q.unit_index ASC, q.id ASC
            """,
            params,
        ).fetchall()
    return [_row_to_question(row) for row in rows]


def get_question(question_id: int) -> dict[str, Any] | None:
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT
                q.id,
                q.document_id,
                d.filename,
                q.page_number,
                q.unit_index,
                q.question_type,
                q.question_text,
                q.options_json,
                q.answer_text,
                q.supporting_quote,
                q.review_status,
                q.reviewed_at,
                q.created_at
            FROM questions q
            JOIN documents d ON d.id = q.document_id
            WHERE q.id = ?
            """,
            (question_id,),
        ).fetchone()
    return _row_to_question(row) if row is not None else None


def update_question_review(
    question_id: int,
    review_status: str,
    question_text: str,
    options: list[str],
    answer_text: str,
    reviewed_at: str | None,
    supporting_quote: str | None = None,
) -> dict[str, Any] | None:
    with get_connection() as conn:
        if supporting_quote is not None:
            cursor = conn.execute(
                """
                UPDATE questions
                SET review_status = ?,
                    question_text = ?,
                    options_json = ?,
                    answer_text = ?,
                    supporting_quote = ?,
                    reviewed_at = ?
                WHERE id = ?
                """,
                (
                    review_status,
                    question_text,
                    json.dumps(options),
                    answer_text,
                    supporting_quote,
                    reviewed_at,
                    question_id,
                ),
            )
        else:
            cursor = conn.execute(
                """
                UPDATE questions
                SET review_status = ?,
                    question_text = ?,
                    options_json = ?,
                    answer_text = ?,
                    reviewed_at = ?
                WHERE id = ?
                """,
                (
                    review_status,
                    question_text,
                    json.dumps(options),
                    answer_text,
                    reviewed_at,
                    question_id,
                ),
            )
        if cursor.rowcount == 0:
            return None
    return get_question(question_id)


def _normalize_answer(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().lower()


def compute_next_interval_days(current_interval: int | None, is_correct: bool) -> int:
    """Spaced repetition ladder:
    - Wrong answer -> 1 day
    - Correct answer/revision -> 3, 7, 14, then 30 days (stays at 30)
    """
    if not is_correct:
        return 1
    if current_interval is None or current_interval <= 1:
        return 3
    if current_interval < 7:
        return 7
    if current_interval < 14:
        return 14
    return 30


def list_approved_questions_for_test(
    doc_id: int | None = None,
    mode: str = "all",
    now_iso: str | None = None,
) -> list[dict[str, Any]]:
    """Strictly return only questions with review_status = 'approved'."""
    if now_iso is None:
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")

    clauses = ["q.review_status = 'approved'"]
    params: list[Any] = []
    if doc_id is not None:
        clauses.append("q.document_id = ?")
        params.append(doc_id)
    if mode == "due":
        clauses.append("rs.next_due_at IS NOT NULL AND rs.next_due_at <= ?")
        params.append(now_iso)

    where_sql = f"WHERE {' AND '.join(clauses)}"
    with get_connection() as conn:
        rows = conn.execute(
            f"""
            SELECT
                q.id,
                q.document_id,
                d.filename,
                q.page_number,
                q.unit_index,
                q.question_type,
                q.question_text,
                q.options_json,
                q.answer_text,
                q.supporting_quote,
                q.review_status,
                q.reviewed_at,
                q.created_at,
                rs.interval_days,
                rs.next_due_at,
                rs.last_result
            FROM questions q
            JOIN documents d ON d.id = q.document_id
            LEFT JOIN revision_state rs ON rs.question_id = q.id
            {where_sql}
            ORDER BY
                CASE WHEN rs.next_due_at IS NOT NULL AND rs.next_due_at <= ? THEN 0 ELSE 1 END ASC,
                q.document_id DESC,
                q.page_number ASC,
                q.unit_index ASC,
                q.id ASC
            """,
            [*params, now_iso],
        ).fetchall()

    results: list[dict[str, Any]] = []
    for row in rows:
        item = _row_to_question(row)
        item["interval_days"] = row["interval_days"]
        item["next_due_at"] = row["next_due_at"]
        item["is_due"] = bool(row["next_due_at"] and row["next_due_at"] <= now_iso)
        results.append(item)
    return results


def update_page_unit_count(doc_id: int, page_number: int, unit_count: int) -> None:
    with get_connection() as conn:
        conn.execute(
            "UPDATE pages SET unit_count = ? WHERE document_id = ? AND page_number = ?",
            (unit_count, doc_id, page_number),
        )


def get_progress_summary(
    doc_id: int | None = None,
    now_iso: str | None = None,
) -> dict[str, Any]:
    """Return coverage (units assessed / all units) and accuracy (correct / attempted)."""
    from app.question_gen import split_into_knowledge_units

    if now_iso is None:
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")

    page_filter = "WHERE document_id = ?" if doc_id is not None else ""
    doc_params: list[Any] = [doc_id] if doc_id is not None else []

    with get_connection() as conn:
        page_rows = conn.execute(
            f"""
            SELECT document_id, page_number, text_content, unit_count
            FROM pages
            {page_filter}
            """,
            doc_params,
        ).fetchall()

        total_units = 0
        backfill_updates: list[tuple[int, int, int]] = []
        for row in page_rows:
            uc = row["unit_count"] or 0
            if uc == 0 and row["text_content"]:
                computed = len(split_into_knowledge_units(row["text_content"]))
                uc = computed
                if computed > 0:
                    backfill_updates.append(
                        (computed, row["document_id"], row["page_number"])
                    )
            total_units += uc

        if backfill_updates:
            conn.executemany(
                "UPDATE pages SET unit_count = ? WHERE document_id = ? AND page_number = ?",
                backfill_updates,
            )

        q_filter = "WHERE q.document_id = ?" if doc_id is not None else ""
        assessed_row = conn.execute(
            f"""
            SELECT COUNT(DISTINCT (q.document_id || ':' || q.page_number || ':' || q.unit_index)) AS units_assessed
            FROM test_answers ta
            JOIN questions q ON q.id = ta.question_id
            {q_filter}
            """,
            doc_params,
        ).fetchone()
        units_assessed = int(assessed_row["units_assessed"] or 0) if assessed_row else 0

        acc_row = conn.execute(
            f"""
            SELECT
                COUNT(*) AS total_attempts,
                COALESCE(SUM(ta.is_correct), 0) AS correct_attempts
            FROM test_answers ta
            JOIN questions q ON q.id = ta.question_id
            {q_filter}
            """,
            doc_params,
        ).fetchone()
        total_attempts = int(acc_row["total_attempts"] or 0) if acc_row else 0
        correct_attempts = int(acc_row["correct_attempts"] or 0) if acc_row else 0

        approved_clause = (
            "WHERE q.review_status = 'approved' AND q.document_id = ?"
            if doc_id is not None
            else "WHERE q.review_status = 'approved'"
        )
        approved_row = conn.execute(
            f"""
            SELECT
                COUNT(*) AS approved_count,
                SUM(CASE WHEN rs.next_due_at IS NOT NULL AND rs.next_due_at <= ? THEN 1 ELSE 0 END) AS due_count
            FROM questions q
            LEFT JOIN revision_state rs ON rs.question_id = q.id
            {approved_clause}
            """,
            [now_iso, *doc_params],
        ).fetchone()
        approved_count = int(approved_row["approved_count"] or 0) if approved_row else 0
        due_count = int(approved_row["due_count"] or 0) if approved_row else 0

        attempt_filter = "WHERE document_id = ?" if doc_id is not None else ""
        recent_rows = conn.execute(
            f"""
            SELECT id, document_id, mode, total_questions, correct_count, attempted_count, submitted_at
            FROM test_attempts
            {attempt_filter}
            ORDER BY id DESC
            LIMIT 8
            """,
            doc_params,
        ).fetchall()

    coverage_pct = round((units_assessed / total_units) * 100, 1) if total_units > 0 else 0.0
    accuracy_pct = round((correct_attempts / total_attempts) * 100, 1) if total_attempts > 0 else 0.0

    recent_attempts = [
        {
            "id": r["id"],
            "document_id": r["document_id"],
            "mode": r["mode"],
            "total_questions": r["total_questions"],
            "correct_count": r["correct_count"],
            "attempted_count": r["attempted_count"],
            "accuracy_pct": (
                round((r["correct_count"] / r["attempted_count"]) * 100, 1)
                if r["attempted_count"] > 0
                else 0.0
            ),
            "submitted_at": r["submitted_at"],
        }
        for r in recent_rows
    ]

    return {
        "units_assessed": units_assessed,
        "total_units": total_units,
        "coverage_pct": coverage_pct,
        "correct_attempts": correct_attempts,
        "total_attempts": total_attempts,
        "accuracy_pct": accuracy_pct,
        "approved_count": approved_count,
        "due_count": due_count,
        "recent_attempts": recent_attempts,
    }


def get_document_map(
    doc_id: int,
    now_iso: str | None = None,
) -> dict[str, Any] | None:
    """Return real per-page Living Book Map metrics and next recommended task."""
    from app.question_gen import split_into_knowledge_units

    if now_iso is None:
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")

    doc = get_document(doc_id)
    if doc is None:
        return None

    with get_connection() as conn:
        # Per-page test attempt aggregates
        ans_rows = conn.execute(
            """
            SELECT
                q.page_number,
                q.unit_index,
                COUNT(ta.id) AS attempts,
                COALESCE(SUM(ta.is_correct), 0) AS correct
            FROM test_answers ta
            JOIN questions q ON q.id = ta.question_id
            WHERE q.document_id = ?
            GROUP BY q.page_number, q.unit_index
            """,
            (doc_id,),
        ).fetchall()

        rev_rows = conn.execute(
            """
            SELECT
                q.id AS question_id,
                q.page_number,
                q.unit_index,
                rs.interval_days,
                rs.next_due_at
            FROM revision_state rs
            JOIN questions q ON q.id = rs.question_id
            WHERE q.document_id = ? AND q.review_status = 'approved'
            """,
            (doc_id,),
        ).fetchall()

    unit_stats: dict[tuple[int, int], dict[str, int]] = {}
    for row in ans_rows:
        key = (row["page_number"], row["unit_index"])
        unit_stats[key] = {
            "attempts": int(row["attempts"] or 0),
            "correct": int(row["correct"] or 0),
        }

    due_by_page: dict[int, int] = {}
    due_by_unit: dict[tuple[int, int], bool] = {}
    total_due = 0
    for row in rev_rows:
        if row["next_due_at"] and row["next_due_at"] <= now_iso:
            pnum = row["page_number"]
            due_by_page[pnum] = due_by_page.get(pnum, 0) + 1
            due_by_unit[(pnum, row["unit_index"])] = True
            total_due += 1

    map_pages: list[dict[str, Any]] = []
    total_units = 0
    total_units_assessed = 0
    total_attempts = 0
    total_correct = 0
    pending_gen_pages = 0
    backfill_updates: list[tuple[int, int, int]] = []

    for page in doc["pages"]:
        pnum = page["page_number"]
        raw_units = split_into_knowledge_units(page["text_content"])
        unit_count = len(raw_units)
        if unit_count > 0:
            backfill_updates.append((unit_count, doc_id, pnum))

        q_list = page["questions"]
        q_by_unit: dict[int, list[dict[str, Any]]] = {}
        approved_count = 0
        pending_review_count = 0
        for q in q_list:
            q_by_unit.setdefault(q["unit_index"], []).append(q)
            if q["review_status"] == "approved":
                approved_count += 1
            elif q["review_status"] == "pending":
                pending_review_count += 1

        page_units: list[dict[str, Any]] = []
        page_attempts = 0
        page_correct = 0
        page_units_assessed = 0

        for idx, unit_text in enumerate(raw_units, start=1):
            st = unit_stats.get((pnum, idx), {"attempts": 0, "correct": 0})
            page_attempts += st["attempts"]
            page_correct += st["correct"]
            is_assessed = st["attempts"] > 0
            if is_assessed:
                page_units_assessed += 1

            unit_qs = q_by_unit.get(idx, [])
            page_units.append(
                {
                    "unit_index": idx,
                    "text": unit_text,
                    "question_count": len(unit_qs),
                    "approved_count": sum(
                        1 for uq in unit_qs if uq["review_status"] == "approved"
                    ),
                    "pending_count": sum(
                        1 for uq in unit_qs if uq["review_status"] == "pending"
                    ),
                    "attempts": st["attempts"],
                    "correct": st["correct"],
                    "assessed": is_assessed,
                    "is_due": bool(due_by_unit.get((pnum, idx), False)),
                }
            )

        coverage_pct = (
            round((page_units_assessed / unit_count) * 100, 1)
            if unit_count > 0
            else 0.0
        )
        accuracy_pct: float | None = (
            round((page_correct / page_attempts) * 100, 1)
            if page_attempts > 0
            else None
        )
        if page_attempts == 0:
            accuracy_band = "untested"
        elif accuracy_pct is not None and accuracy_pct < 50.0:
            accuracy_band = "low"
        elif accuracy_pct is not None and accuracy_pct < 80.0:
            accuracy_band = "mid"
        else:
            accuracy_band = "high"

        if page["questions_status"] == "pending":
            pending_gen_pages += 1

        total_units += unit_count
        total_units_assessed += page_units_assessed
        total_attempts += page_attempts
        total_correct += page_correct

        clean_text = re.sub(r"\s+", " ", page["text_content"]).strip()
        if len(clean_text) > 220:
            truncated = clean_text[:220]
            last_space = truncated.rfind(" ")
            text_preview = (truncated[:last_space] if last_space > 80 else truncated).rstrip(" ,;:-") + "…"
        else:
            text_preview = clean_text
        map_pages.append(
            {
                "page_number": pnum,
                "unit_count": unit_count,
                "units_assessed": page_units_assessed,
                "coverage_pct": coverage_pct,
                "attempts": page_attempts,
                "correct": page_correct,
                "accuracy_pct": accuracy_pct,
                "accuracy_band": accuracy_band,
                "due_count": due_by_page.get(pnum, 0),
                "needs_manual_check": page["needs_manual_check"],
                "flag_reasons": page["flag_reasons"],
                "questions_status": page["questions_status"],
                "question_count": len(q_list),
                "approved_count": approved_count,
                "pending_review_count": pending_review_count,
                "rejected_count": page["rejected_count"],
                "text_preview": text_preview,
                "units": page_units,
            }
        )

    if backfill_updates:
        with get_connection() as conn:
            conn.executemany(
                "UPDATE pages SET unit_count = ? WHERE document_id = ? AND page_number = ?",
                backfill_updates,
            )

    overall_coverage_pct = (
        round((total_units_assessed / total_units) * 100, 1)
        if total_units > 0
        else 0.0
    )
    overall_accuracy_pct: float | None = (
        round((total_correct / total_attempts) * 100, 1)
        if total_attempts > 0
        else None
    )

    if total_due > 0:
        next_task = {
            "action": "test_due",
            "label": "Continue",
            "detail": f"{total_due} revision{'s' if total_due != 1 else ''} due now",
            "target_tab": "test",
            "mode": "due",
        }
    elif doc["pending_review_count"] > 0:
        cnt = doc["pending_review_count"]
        next_task = {
            "action": "review",
            "label": "Continue",
            "detail": f"{cnt} question{'s' if cnt != 1 else ''} awaiting review",
            "target_tab": "review",
            "mode": None,
        }
    elif pending_gen_pages > 0:
        next_task = {
            "action": "generate",
            "label": "Continue",
            "detail": f"{pending_gen_pages} page{'s' if pending_gen_pages != 1 else ''} ready for question generation",
            "target_tab": "extract",
            "mode": None,
        }
    elif doc["approved_count"] > 0:
        cnt = doc["approved_count"]
        next_task = {
            "action": "test_all",
            "label": "Continue",
            "detail": f"Practice {cnt} approved question{'s' if cnt != 1 else ''}",
            "target_tab": "test",
            "mode": "all",
        }
    else:
        next_task = {
            "action": "extract",
            "label": "Continue",
            "detail": "Inspect extracted pages",
            "target_tab": "extract",
            "mode": None,
        }

    return {
        "document_id": doc_id,
        "filename": doc["filename"],
        "page_count": doc["page_count"],
        "flagged_count": doc["flagged_count"],
        "uploaded_at": doc["uploaded_at"],
        "total_units": total_units,
        "units_assessed": total_units_assessed,
        "coverage_pct": overall_coverage_pct,
        "total_attempts": total_attempts,
        "correct_attempts": total_correct,
        "accuracy_pct": overall_accuracy_pct,
        "due_count": total_due,
        "approved_count": doc["approved_count"],
        "pending_review_count": doc["pending_review_count"],
        "question_count": doc["question_count"],
        "next_task": next_task,
        "pages": map_pages,
    }


def grade_and_record_test(
    answers: list[dict[str, Any]],
    doc_id: int | None = None,
    mode: str = "all",
    now_dt: datetime | None = None,
) -> dict[str, Any]:
    """Automatically grade submitted answers for approved questions and update revision schedules."""
    if not answers:
        raise ValueError("No answers submitted.")

    now = now_dt if now_dt is not None else datetime.now(timezone.utc)
    now_iso = now.isoformat(timespec="seconds")

    graded_results: list[dict[str, Any]] = []
    correct_count = 0
    attempted_count = len(answers)

    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO test_attempts (
                document_id, mode, total_questions, correct_count, attempted_count, submitted_at
            )
            VALUES (?, ?, ?, 0, ?, ?)
            """,
            (doc_id, mode, attempted_count, attempted_count, now_iso),
        )
        attempt_id = cursor.lastrowid
        assert attempt_id is not None

        for entry in answers:
            qid = int(entry["question_id"])
            user_answer = str(entry.get("user_answer", "")).strip()

            q_row = conn.execute(
                """
                SELECT
                    q.id,
                    q.document_id,
                    d.filename,
                    q.page_number,
                    q.unit_index,
                    q.question_type,
                    q.question_text,
                    q.options_json,
                    q.answer_text,
                    q.supporting_quote,
                    q.review_status,
                    rs.interval_days
                FROM questions q
                JOIN documents d ON d.id = q.document_id
                LEFT JOIN revision_state rs ON rs.question_id = q.id
                WHERE q.id = ?
                """,
                (qid,),
            ).fetchone()

            if q_row is None:
                raise ValueError(f"Question {qid} not found.")
            if q_row["review_status"] != "approved":
                raise ValueError(
                    f"Question {qid} is not approved and cannot appear in tests."
                )

            correct_answer = q_row["answer_text"]
            is_correct = bool(
                user_answer and _normalize_answer(user_answer) == _normalize_answer(correct_answer)
            )
            if is_correct:
                correct_count += 1

            interval_days = compute_next_interval_days(q_row["interval_days"], is_correct)
            next_due_dt = now + timedelta(days=interval_days)
            next_due_iso = next_due_dt.isoformat(timespec="seconds")

            conn.execute(
                """
                INSERT INTO test_answers (
                    attempt_id, question_id, user_answer, correct_answer,
                    is_correct, interval_days, next_due_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    attempt_id,
                    qid,
                    user_answer,
                    correct_answer,
                    1 if is_correct else 0,
                    interval_days,
                    next_due_iso,
                ),
            )

            conn.execute(
                """
                INSERT INTO revision_state (
                    question_id, interval_days, next_due_at, last_result, last_reviewed_at
                )
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(question_id) DO UPDATE SET
                    interval_days = excluded.interval_days,
                    next_due_at = excluded.next_due_at,
                    last_result = excluded.last_result,
                    last_reviewed_at = excluded.last_reviewed_at
                """,
                (qid, interval_days, next_due_iso, 1 if is_correct else 0, now_iso),
            )

            graded_results.append(
                {
                    "question_id": qid,
                    "document_id": q_row["document_id"],
                    "filename": q_row["filename"],
                    "page_number": q_row["page_number"],
                    "unit_index": q_row["unit_index"],
                    "question_type": q_row["question_type"],
                    "question_text": q_row["question_text"],
                    "user_answer": user_answer,
                    "correct_answer": correct_answer,
                    "is_correct": is_correct,
                    "supporting_quote": q_row["supporting_quote"],
                    "interval_days": interval_days,
                    "next_due_at": next_due_iso,
                }
            )

        conn.execute(
            "UPDATE test_attempts SET correct_count = ? WHERE id = ?",
            (correct_count, attempt_id),
        )

    progress = get_progress_summary(doc_id=doc_id, now_iso=now_iso)
    test_accuracy_pct = (
        round((correct_count / attempted_count) * 100, 1) if attempted_count > 0 else 0.0
    )

    return {
        "attempt_id": attempt_id,
        "correct_count": correct_count,
        "attempted_count": attempted_count,
        "test_accuracy_pct": test_accuracy_pct,
        "results": graded_results,
        "progress": progress,
    }


def save_page_questions(
    doc_id: int,
    page_number: int,
    status: str,
    questions: list[dict[str, Any]],
    rejected_count: int,
    generated_at: str,
    unit_count: int = 0,
) -> bool:
    """Atomically store generated questions for a page if it is not already done.

    Returns True if saved, False if the page was already marked 'done'.
    """
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT questions_status
            FROM pages
            WHERE document_id = ? AND page_number = ?
            """,
            (doc_id, page_number),
        ).fetchone()
        if row is None or row["questions_status"] == "done":
            return False

        conn.execute(
            "DELETE FROM questions WHERE document_id = ? AND page_number = ?",
            (doc_id, page_number),
        )
        if questions:
            conn.executemany(
                """
                INSERT INTO questions (
                    document_id,
                    page_number,
                    unit_index,
                    question_type,
                    question_text,
                    options_json,
                    answer_text,
                    supporting_quote,
                    created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        doc_id,
                        page_number,
                        q["unit_index"],
                        q["question_type"],
                        q["question_text"],
                        json.dumps(q["options"]),
                        q["answer_text"],
                        q["supporting_quote"],
                        generated_at,
                    )
                    for q in questions
                ],
            )

        conn.execute(
            """
            UPDATE pages
            SET questions_status = ?,
                questions_generated_at = ?,
                rejected_count = ?,
                unit_count = ?
            WHERE document_id = ? AND page_number = ?
            """,
            (status, generated_at, rejected_count, unit_count, doc_id, page_number),
        )
    return True


def delete_document(doc_id: int) -> bool:
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
        deleted = cursor.rowcount > 0
    if deleted:
        pdf_file = DB_PATH.parent / "uploads" / f"{doc_id}.pdf"
        if pdf_file.is_file():
            try:
                pdf_file.unlink()
            except OSError:
                pass
    return deleted
