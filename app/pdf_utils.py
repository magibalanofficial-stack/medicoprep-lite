from __future__ import annotations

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
