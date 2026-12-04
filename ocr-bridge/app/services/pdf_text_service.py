from io import BytesIO
from pathlib import Path
from typing import BinaryIO, Dict, List

from pypdf import PdfReader


def extract_pdf_text(file_path: str, language_hints: List[str] = None) -> Dict[str, object]:
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"File not found: {file_path}")
    if not path.is_file():
        raise ValueError(f"Not a file: {file_path}")
    if path.suffix.lower() != ".pdf":
        raise ValueError(f"Unsupported file type: {path.suffix}")

    return read_pdf(str(path))


def extract_pdf_bytes(content: bytes) -> Dict[str, object]:
    return read_pdf(BytesIO(content))


def read_pdf(source: str | BinaryIO) -> Dict[str, object]:
    reader = PdfReader(source)
    page_count = len(reader.pages)
    page_texts = []
    for page in reader.pages:
        text = page.extract_text() or ""
        page_texts.append(text)
    text = "\n\n".join(page_texts).strip()
    text_preview = text[:1000]
    metadata = {
        "title": reader.metadata.title if reader.metadata else None,
        "author": reader.metadata.author if reader.metadata else None,
        "creator": reader.metadata.creator if reader.metadata else None,
        "producer": reader.metadata.producer if reader.metadata else None,
        "creationDate": getattr(reader.metadata, "creation_date", None).isoformat() if reader.metadata and getattr(reader.metadata, "creation_date", None) else None,
        "modDate": getattr(reader.metadata, "modification_date", None).isoformat() if reader.metadata and getattr(reader.metadata, "modification_date", None) else None,
    }
    warnings: List[str] = []

    # TODO: add OCRmyPDF/Tesseract in a later milestone for scanned image PDFs.
    engine = "native-pdf-text"
    confidence = 0.0 if not text else min(1.0, max(0.2, len(text) / 2000))
    if not text:
        warnings.append("No native text found. OCR fallback is not implemented yet.")

    return {
        "text": text,
        "textPreview": text_preview,
        "pageCount": page_count,
        "engine": engine,
        "confidence": confidence,
        "metadata": metadata,
        "warnings": warnings
    }
