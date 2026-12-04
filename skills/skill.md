# avvado Skill

## Project Identity

avvado is an AI-driven document operations system.

The goal is not only to archive scanned documents, but to understand them, extract actionable information, and create todos from document content.

avvado should behave as a product layer around document management systems such as Mayan EDMS. Mayan or another DMS may be used as an external archive provider, but avvado owns the application logic, AI workflow, todo system, document processing state, and user experience.

Core idea:

```txt
Scanned document
  → OCR / text extraction
  → AI analysis
  → document classification
  → metadata extraction
  → todo/action creation
  → optional DMS import/archive
```

avvado should focus on:

* document ingestion
* OCR/text extraction
* AI-based document understanding
* todos/actions derived from documents
* processing transparency
* clean admin/frontend UI
* extensible DMS provider integration

## Technology Base

avvado is based on the Yappio ecosystem.

Use the same architectural direction and quality expectations as existing Yappio-based projects such as Kelambul and Yappos.

Main stack:

* Node.js
* TypeScript
* Yappio server
* Yappio client
* React
* Vite
* MUI
* MongoDB
* Docker
* Optional Python/FastAPI OCR bridge

Use npm workspaces.

Expected top-level structure:

```txt
avvado/
  app/
  shared/
  server/
  ocr-bridge/
  docker/
  skills/
```

## Module Responsibilities

### app

The `app` module contains the frontend and admin panel.

It must use:

* Vite
* React
* TypeScript
* MUI
* yappio-client

The app is secured by the established Yappio login flow, similar to Kelambul and Yappos.

The app should contain:

* dashboard
* documents page
* document details page
* todos page
* inbox page
* processing queue page
* categories page
* settings page

The app must never connect directly to MongoDB.

The app communicates with the server through the Yappio client / server API.

### shared

The `shared` module contains shared code used by app and server.

It may contain:

* shared types
* enums
* DTOs
* contracts
* route constants
* permission constants
* status definitions

It must not contain:

* server-only database logic
* Yappio collection definitions
* direct MongoDB logic
* frontend-only components

### server

The `server` module contains the Yappio-based backend.

It must use:

* yappio-server
* Yappio collections/models
* MongoDB through Yappio configuration

The server owns:

* business logic
* document records
* todos
* processing jobs
* category configuration
* AI analysis orchestration
* folder ingestion
* OCR bridge communication
* future DMS provider integration

The server is the only module that connects to MongoDB.

Do not create raw Mongoose models.

Use Yappio models/collections only.

### ocr-bridge

The `ocr-bridge` module is an optional specialized OCR/text extraction service.

It should be implemented as a separate Python/FastAPI service.

It exposes HTTP endpoints such as:

```txt
GET  /health
POST /extract-text
```

It may use libraries such as:

* pypdf
* PyMuPDF
* pdfplumber
* Tesseract
* OCRmyPDF

The first version may only support native PDF text extraction and leave stronger OCR as an extension point.

The OCR bridge must not connect to MongoDB.

The OCR bridge must not depend on Yappio.

### docker

The `docker` module contains Docker Compose setup.

Docker provides infrastructure such as:

* MongoDB
* app container
* server container
* ocr-bridge container

The database is provided by Docker.

The server connects to the Docker-provided database through environment variables.

The app and ocr-bridge must not connect directly to the database.

## Database Rules

MongoDB is provided as a Docker service.

The server connects to MongoDB through Yappio.

Do not introduce direct database access from the app.

Do not introduce direct database access from ocr-bridge.

Do not create raw Mongoose schemas or models.

Use Yappio models/collections.

Correct:

```txt
server → yappio-server → MongoDB
```

Incorrect:

```txt
app → MongoDB
ocr-bridge → MongoDB
server → raw mongoose models
```

## Yappio Model Rule

All persistent server data must be represented through Yappio collection/model patterns.

Do not use raw Mongoose models unless the user explicitly changes the architectural decision.

Core collections should include:

* Document
* DocumentTodo
* DocumentAnalysis
* DocumentCategory
* ProcessingJob
* AppSetting
* DmsProviderConfig

These names may be adapted to existing Yappio naming conventions, but the conceptual model should remain.

## Core Domain Concepts

### Document

Represents a document known to avvado.

A document may or may not already exist in an external DMS.

Important fields:

* title
* original filename
* generated filename
* source path
* import path
* document type
* cabinet/category
* tags
* metadata
* processing status
* optional DMS provider
* optional external DMS document ID

### DocumentTodo

Represents an action extracted from a document.

Examples:

* pay invoice
* reply to letter
* renew contract
* check deadline
* upload missing proof
* verify important information

Important fields:

* document ID
* title
* description
* due date
* priority
* status
* source
* confidence
* extracted evidence

### DocumentAnalysis

Represents the OCR/AI analysis result.

Important fields:

* extracted text preview
* summary
* detected language
* extracted entities
* suggested title
* suggested tags
* suggested metadata
* suggested todos
* confidence
* raw model output if useful for debugging

### DocumentCategory

Represents folder/category mapping.

Example:

```txt
02.fahrzeuge
  → document type: Fahrzeuge
  → cabinet: Fahrzeuge
  → base tags: Cars
```

### ProcessingJob

Represents an ingestion or analysis job.

It is used for visibility and debugging.

Important statuses:

* pending
* running
* completed
* failed

## Design System Rules

avvado must use a design system.

Do not scatter styling randomly across components.

Do not use inline CSS for normal styling.

Avoid:

```tsx
<div style={{ marginTop: 12, color: "red" }} />
```

Prefer:

* MUI theme
* reusable design-system components
* MUI `sx` only when reasonable and local
* shared layout components
* theme tokens
* reusable status components

The visual direction should feel like:

```txt
document archive + productivity dashboard + calm admin tool
```

Suggested style:

* warm paper-like background
* deep ink blue primary color
* subtle accent color for actions
* soft white cards
* readable typography
* calm status colors
* clear spacing
* dashboard-first structure

Design-system components should include:

* avvadoShell
* avvadoPage
* avvadoCard
* StatusBadge
* EmptyState
* PageHeader
* SectionHeader
* TodoCard
* DocumentCard
* ProcessingStatusBadge
* ConfidenceBadge

## Frontend Rules

Use React + Vite + TypeScript.

Use yappio-client for API/auth integration.

Use the Yappio login/auth pattern already known from Kelambul/Yappos.

Keep frontend business logic separated by feature.

Recommended structure:

```txt
app/src/
  design-system/
  auth/
  features/
    dashboard/
    documents/
    todos/
    inbox/
    processing/
    categories/
    settings/
```

Do not build everything into `App.tsx`.

Do not create one huge component file.

Use small, focused components.

## Server Rules

Use yappio-server.

Use Yappio collections.

Keep services focused.

Recommended structure:

```txt
server/src/
  collections/
  features/
  services/
  integrations/
  config/
  utils/
```

The server should expose APIs for:

* documents
* todos
* categories
* processing jobs
* settings

The server should contain extension points for:

* AI providers
* OCR providers
* DMS providers
* ingestion providers

## OCR Rules

The OCR bridge is an external HTTP service.

The server calls the OCR bridge.

The OCR bridge returns structured extraction results.

The OCR bridge should not decide business logic.

Correct:

```txt
server sends file path to ocr-bridge
ocr-bridge extracts text
server receives text
server performs AI/document/todo workflow
```

Incorrect:

```txt
ocr-bridge creates todos
ocr-bridge writes database records
ocr-bridge decides avvado business workflow
```

## AI Rules

AI output must be structured.

Prefer JSON responses.

Do not rely on free-text AI output for persistence.

AI results must be validated before use.

AI analysis should produce:

* title
* filename suggestion
* document type
* cabinet/category
* tags
* metadata
* todos
* confidence

If confidence is low, mark the document as needing review.

Do not silently apply questionable results.

Fallback logic must be deterministic and understandable.

## Filename Rules

Generated filenames must be safe.

A filename must:

* not contain slashes
* not contain backslashes
* not contain Windows-invalid characters
* not contain control characters
* not perform path traversal
* end with `.pdf`
* avoid excessive length
* avoid overwriting existing files

Preferred format:

```txt
YYYY-MM-DD_Sender_DocumentTopic.pdf
```

Examples:

```txt
2026-05-30_HUK_KFZ-Versicherung_BMW.pdf
2026-06-01_Arbeitgeber_Gehaltsabrechnung.pdf
2026-04-15_Finanzamt_Steuerbescheid.pdf
```

Fallback format:

```txt
YYYY-MM-DD_<CategoryLabel>_<OriginalName>.pdf
```

## Ingestion Rules

Folder ingestion should be optional.

Use an environment variable such as:

```txt
AVVADO_INGESTION_ENABLED=true
```

When a PDF is dropped into a configured scan inbox:

1. Wait until the file is stable.
2. Avoid processing partially written files.
3. Extract text through OCR bridge.
4. Analyze document.
5. Create document record.
6. Create analysis record.
7. Create todos if detected.
8. Create/update processing job.
9. Move/rename file only if configured.
10. If anything fails, create a visible processing error.

Do not delete source files unless explicitly configured.

## DMS Integration Rules

avvado should not be tightly coupled to Mayan.

Create DMS provider interfaces.

First implementation may be a NoopDmsProvider.

Future providers may include:

* MayanDmsProvider
* PaperlessDmsProvider
* FilesystemDmsProvider

avvado owns its own document records.

External DMS IDs are references only.

Correct:

```txt
avvadoDocument
  dmsProvider: "mayan"
  dmsDocumentId: "..."
```

Incorrect:

```txt
avvado depends on Mayan UI or internal Mayan database tables
```

## Docker Rules

The Docker setup should include:

* mongo
* server
* app
* ocr-bridge

Mayan may be added later as an optional DMS provider.

The shared DB is provided by Docker.

The server connects to it.

The app does not connect to MongoDB.

The ocr-bridge does not connect to MongoDB.

Document folders should be mounted into server and ocr-bridge if needed.

Example mount:

```txt
/mnt/nas/documents/stammordner:/documents
```

Inside containers, use container paths such as:

```txt
/documents/02.fahrzeuge/scan-inbox
/documents/02.fahrzeuge/mayan-import
```

Do not hardcode host-specific paths into business logic.

Use environment variables/configuration.

## No Overengineering Rule

Do not overengineer.

Do not introduce abstractions unless they solve an actual near-term need.

Do not introduce workarounds.

Do not hide architectural problems behind hacks.

Prefer clear, boring, maintainable code.

If something is not possible cleanly, surface it clearly instead of adding a workaround.

Correct:

```txt
Create a clear provider interface because AI/OCR/DMS are planned extension points.
```

Incorrect:

```txt
Create five layers of generic abstractions for a feature that has only one implementation.
```

Correct:

```txt
Use a simple fallback analysis provider when AI is not configured.
```

Incorrect:

```txt
Fake AI results in unrelated service logic.
```

## Implementation Priorities

First milestone:

```txt
Project foundation
  → npm workspaces
  → app/shared/server
  → Docker MongoDB
  → Yappio server collections
  → Vite app
  → design system
  → basic pages
```

Second milestone:

```txt
Document ingestion
  → folder watcher
  → file stability check
  → OCR bridge call
  → document record
  → processing job
```

Third milestone:

```txt
AI analysis
  → structured analysis provider
  → fallback provider
  → document analysis record
  → todo creation
  → needs-review flow
```

Fourth milestone:

```txt
DMS integration
  → DMS provider interface
  → Mayan provider
  → external document links
```

## Code Quality Expectations

Use TypeScript strictly.

Prefer explicit types for domain objects.

Keep files focused.

Avoid huge components and huge services.

Avoid duplicated domain strings.

Move shared statuses/enums into `shared`.

Use clear naming.

Use feature-based structure.

Keep logs useful but not noisy.

Ensure code can be typechecked.

## Acceptance Expectations

A correct implementation should:

* use npm workspaces
* use Vite for the app
* use yappio-client in the app
* use yappio-server in the server
* define server persistence through Yappio collections/models
* not use raw Mongoose models
* provide Docker MongoDB
* connect server to Docker MongoDB
* provide a design system
* avoid inline CSS
* include app pages for dashboard/documents/todos/inbox/processing/categories/settings
* include shared types/contracts
* include OCR bridge API
* include extension points for AI/OCR/DMS
* avoid Mayan-specific implementation in the first foundation unless explicitly requested
* keep the implementation clean and understandable
