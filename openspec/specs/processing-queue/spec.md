# processing-queue Specification

## Purpose

Describes what an operator can do with processing jobs on the admin site: review a job, run its document again,
remove a job from the queue and clear completed jobs, with confirmations wherever something is removed.

## Requirements

### Requirement: Run a job's document again
The job review page SHALL offer "Run again". It SHALL queue the job's document for text extraction and AI analysis
again, reset the same job to pending, and replace the document's earlier analysis and AI to-dos when the run finishes.

#### Scenario: Run again after a timeout
- **WHEN** an operator presses "Run again" on a job whose analysis failed with a timeout
- **THEN** the job shows pending, then running, then the new result on the same review page without a manual reload

#### Scenario: Manual to-dos survive
- **WHEN** a document that has a to-do a person created is run again
- **THEN** that to-do is kept and only AI to-dos are replaced

#### Scenario: Waiting for the daily limit
- **WHEN** a document of an account whose daily AI limit is used up is run again
- **THEN** its text is extracted and the document waits for AI, as other waiting documents do

### Requirement: Run again is refused when it cannot work
The API SHALL refuse to run a job again while the same document is pending or running, when the job has no document,
or when the document's file is no longer available, and the site SHALL say why.

#### Scenario: Already running
- **WHEN** an operator presses "Run again" twice quickly
- **THEN** the second request is answered 409 and only one run happens

#### Scenario: Document deleted
- **WHEN** the job's document no longer exists
- **THEN** "Run again" is disabled and the page says the document was deleted

#### Scenario: File gone
- **WHEN** the document came from a source folder and its file was removed there
- **THEN** the API answers 409 with "The file is no longer available." and the job is unchanged

### Requirement: Jobs belong to their account
Running again, removing and clearing SHALL only work on the operator's own jobs, as listing already does.

#### Scenario: Another account's job
- **WHEN** an operator calls run-again with the id of another account's job
- **THEN** the API answers 404

### Requirement: Remove from queue keeps the document
Removing a job from the queue SHALL delete only the job record. The site SHALL call it "Remove from queue", ask for
confirmation and say that the document stays in the archive.

#### Scenario: Confirmed removal
- **WHEN** an operator presses "Remove from queue" and confirms
- **THEN** the job is gone from the queue and the document is still on the main site

#### Scenario: Cancelled removal
- **WHEN** an operator presses "Remove from queue" and cancels
- **THEN** nothing is removed

### Requirement: Clear completed asks first
"Clear completed" SHALL ask for confirmation, stating how many completed or skipped jobs it removes, and SHALL only
remove job records.

#### Scenario: Clearing three jobs
- **WHEN** the queue has three completed jobs and the operator presses "Clear completed"
- **THEN** the dialog says three jobs are removed and their documents stay, and only after confirming are they removed
