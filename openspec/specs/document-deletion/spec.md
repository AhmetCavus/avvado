# document-deletion Specification

## Purpose

Defines what deleting a document removes and what it never touches, how a deletion is confirmed on the admin site,
and how the main site reflects a deletion made somewhere else.

## Requirements

### Requirement: Deleting a document removes everything avvado holds for it
Deleting a document SHALL remove the document, its stored upload, its analyses, its to-dos and its processing jobs.
It SHALL NOT change, move or delete the original file in a source folder or SMB share.

#### Scenario: Uploaded document
- **WHEN** an uploaded document is deleted
- **THEN** the document, its stored PDF, analysis, to-dos and jobs are gone

#### Scenario: Document from a source folder
- **WHEN** a document read from a source folder is deleted
- **THEN** avvado's records are gone and the file in the folder is unchanged

### Requirement: Safe delete on the admin site
The admin site SHALL offer "Delete document" on each queue entry and on the job review page. It SHALL first show a
dialog that names the file, lists what is removed, says that source files stay, and needs an explicit confirmation.

#### Scenario: Confirmed deletion
- **WHEN** an operator presses "Delete document" for "eprimo_nachricht_4175433.pdf" and confirms
- **THEN** the document is deleted, the job disappears from the queue, and the site confirms the deletion

#### Scenario: Cancelled deletion
- **WHEN** the operator closes the dialog or presses "Cancel"
- **THEN** nothing is deleted

#### Scenario: Destructive button is not the default
- **WHEN** the dialog opens
- **THEN** the focus is on "Cancel", so pressing Enter does not delete

#### Scenario: Job without a document
- **WHEN** a job's document was already deleted
- **THEN** "Delete document" is not offered for that job

### Requirement: The main site reflects deletions made elsewhere
The main site SHALL load its documents, to-dos and dashboard again whenever the page becomes visible, and a document
page for a deleted document SHALL say that the document no longer exists and link to the document list.

#### Scenario: PWA in the background
- **WHEN** a document is deleted on the admin site while the main site is open in the background, and the person
  switches back to it
- **THEN** the document is no longer in the list, without a manual reload

#### Scenario: Open document page
- **WHEN** the person returns to the page of the deleted document
- **THEN** the page says the document no longer exists and offers a link to the document list, not an error
