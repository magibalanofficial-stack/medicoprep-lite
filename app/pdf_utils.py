from __future__ import annotations

from pathlib import Path
import re
from typing import Any

import pymupdf

MAX_PAGES = 20
MIN_TEXT_CHARS = 80


class PDFExtractionError(ValueError):
    """Raised when an uploaded PDF cannot be accepted or parsed."""


def extract_pdf_pages(pdf_bytes: bytes) -> list[dict[str, Any]]:
    """Extract text and manual-check flags from each page of a PDF."""
    if not pdf_bytes:
        raise PDFExtractionError("The uploaded file is empty.")

    if not pdf_bytes.startswith(b"%PDF-"):
        raise PDFExtractionError("The uploaded file is not a valid PDF document.")

    try:
        doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise PDFExtractionError(f"Could not read PDF file: {exc}") from exc

    with doc:
        if doc.needs_pass:
            raise PDFExtractionError(
                "Password-protected PDFs are not supported. Please upload an unlocked PDF."
            )

        page_count = doc.page_count
        if page_count == 0:
            raise PDFExtractionError("This PDF contains no pages.")
        if page_count > MAX_PAGES:
            raise PDFExtractionError(
                f"This PDF has {page_count} pages. The maximum allowed is {MAX_PAGES} pages."
            )

        extracted: list[dict[str, Any]] = []
        for index in range(page_count):
            page = doc.load_page(index)
            raw_text = page.get_text("text") or ""
            text_content = raw_text.replace("\r\n", "\n").replace("\r", "\n").strip()

            char_count = len(text_content)
            word_count = len(text_content.split()) if text_content else 0
            image_count = len(page.get_images(full=True))

            flag_reasons: list[str] = []
            if char_count == 0:
                flag_reasons.append("No extractable text")
            elif char_count < MIN_TEXT_CHARS:
                flag_reasons.append(f"Little text ({char_count} chars)")

            if image_count > 0:
                label = "image" if image_count == 1 else "images"
                flag_reasons.append(f"Contains {image_count} {label}")

            extracted.append(
                {
                    "page_number": index + 1,
                    "text_content": text_content,
                    "char_count": char_count,
                    "word_count": word_count,
                    "image_count": image_count,
                    "needs_manual_check": len(flag_reasons) > 0,
                    "flag_reasons": flag_reasons,
                }
            )

    return extracted


def render_pdf_page_png(pdf_path: Path, page_number: int, dpi: int = 144) -> bytes:
    """Render a 1-based page from a PDF file as PNG bytes."""
    with pymupdf.open(pdf_path) as doc:
        if page_number < 1 or page_number > doc.page_count:
            raise PDFExtractionError(f"Page {page_number} is out of range.")
        page = doc.load_page(page_number - 1)
        pix = page.get_pixmap(dpi=dpi, alpha=False)
        return pix.tobytes("png")


def find_quote_rects(pdf_path: Path, page_number: int, quote: str) -> dict[str, Any]:
    """Locate exact supporting quote bounding boxes on a PDF page via PyMuPDF.

    Returns normalized 0..1 coordinates. Never guesses or highlights a wrong location.
    """
    clean_quote = re.sub(r"\s+", " ", (quote or "")).strip()
    if not clean_quote:
        return {"has_pdf": True, "found": False, "rects": []}

    with pymupdf.open(pdf_path) as doc:
        if page_number < 1 or page_number > doc.page_count:
            return {"has_pdf": True, "found": False, "rects": []}

        page = doc.load_page(page_number - 1)
        rect = page.rect
        w, h = float(rect.width), float(rect.height)
        if w <= 0 or h <= 0:
            return {"has_pdf": True, "found": False, "rects": []}

        flags = getattr(pymupdf, "TEXT_DEHYPHENATE", 0)
        hits = page.search_for(clean_quote, flags=flags)
        if not hits:
            # Try exact raw quote string as fallback
            hits = page.search_for(quote.strip())

        if not hits:
            return {"has_pdf": True, "found": False, "rects": [], "page_width": w, "page_height": h}

        normalized = [
            {
                "x0": max(0.0, min(1.0, float(r.x0) / w)),
                "y0": max(0.0, min(1.0, float(r.y0) / h)),
                "x1": max(0.0, min(1.0, float(r.x1) / w)),
                "y1": max(0.0, min(1.0, float(r.y1) / h)),
            }
            for r in hits
        ]
        return {
            "has_pdf": True,
            "found": True,
            "rects": normalized,
            "page_width": w,
            "page_height": h,
        }
