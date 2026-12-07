# Proposal

## Why

The OCR bridge doesn't do OCR: it uses only `pypdf`, which reads the text layer already embedded in a PDF. Scanned
paper (PDFs from scanner apps or multifunction printers, and photos) has no text layer, so it comes back `empty` and the
agent never sees any text. A NAS archive mostly contains such scans, so SMB auto-scan (`smb-auto-scan`) is of little use
without real OCR.

## What Changes

- Add real OCR to the bridge, for German and English by default (`deu`, `eng`), with the existing OCR language
  setting passed through.
- PDFs: read the text layer first. Use OCR only when the layer is missing or almost empty, page by page where useful,
  so digital PDFs stay fast.
- Accept images as input: JPG, PNG and TIFF, including multi-page TIFF.
- Report which method was used (text layer, OCR or mixed) and an OCR confidence, so the review can show weak results.
- The server publishes the list of supported file types. Wizards and uploads offer only those types, so adding a type
  later (for example Office files) needs no change in the site.
- Uploads accept the supported image types next to PDF, within the existing size limit.

## Capabilities

### New Capabilities

- `text-extraction`: which file types avvado supports, how text is obtained from each (text layer, OCR, fallback rules),
  OCR languages, the reported method and confidence, and the published list of supported types.

### Modified Capabilities

None. There are no specs yet.

## Impact

- `ocr-bridge/`: new OCR dependencies (for example Tesseract with `deu`/`eng` data, or OCRmyPDF) in `requirements.txt`
  and the `Dockerfile`. The image gets larger and OCR uses more CPU and time per page.
- `ocr-bridge/app/main.py` and the extraction service: image input, fallback logic, method and confidence in the
  response, and an updated `/health` engine name.
- `server/app/features/ocr/OcrBridgeClient.ts` and `shared` OCR contracts: new response fields, longer timeouts.
- `server/app/features/documents/document.routes.ts`: uploads accept image types, not only `application/pdf`.
- `DocumentIngestionProcessor`: handle images and the new extraction method.
- Processing time per scanned document goes up noticeably. The queue has to tolerate that.
