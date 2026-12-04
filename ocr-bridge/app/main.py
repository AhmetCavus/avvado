from fastapi import Body, FastAPI, HTTPException
from pydantic import BaseModel
from typing import Dict, List

from .services.pdf_text_service import extract_pdf_bytes, extract_pdf_text

app = FastAPI(title="avvado OCR Bridge", version="0.1.0")


class ExtractRequest(BaseModel):
    filePath: str
    languageHints: List[str] = []


class ExtractResponse(BaseModel):
    text: str
    textPreview: str
    pageCount: int
    engine: str
    confidence: float
    metadata: Dict[str, str | None]
    warnings: List[str]


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "engine": "native-pdf-text"}


@app.post("/extract-text", response_model=ExtractResponse)
def extract_text(payload: ExtractRequest):
    try:
        extraction = extract_pdf_text(payload.filePath, payload.languageHints)
        return ExtractResponse(**extraction)
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except PermissionError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"OCR extraction failed: {error}") from error


@app.post("/extract-upload", response_model=ExtractResponse)
def extract_upload(content: bytes = Body(media_type="application/pdf")):
    try:
        return ExtractResponse(**extract_pdf_bytes(content))
    except Exception as error:
        raise HTTPException(status_code=400, detail="The PDF could not be read.") from error
