# ai-usage-limits Specification

## Purpose

Keeps the cost of AI analysis bounded per account while letting every account use it, and lets operators raise the
bound for trusted accounts.

## Requirements

### Requirement: Daily AI analysis limit

Each account SHALL be limited to a number of AI analyses per day. The default limit is 20, and 200 for accounts
holding `ai.raised`. Operators SHALL be able to change both numbers in the settings. Operators themselves are not
limited.

#### Scenario: Within the limit
- **WHEN** an account without `ai.raised` has had 19 analyses today and a document is ready for analysis
- **THEN** the document is analyzed

#### Scenario: Raised limit
- **WHEN** an account holding `ai.raised` has had 20 analyses today and another document is ready
- **THEN** the document is analyzed

#### Scenario: Operator changes the default
- **WHEN** an operator sets the default daily limit to 5
- **THEN** accounts without `ai.raised` get at most 5 analyses per day from then on

### Requirement: What counts as an analysis

Every request to the agent for a document SHALL count as one analysis, including a failed one and a repeated
analysis of the same document. Text extraction, and processing while AI is turned off, MUST NOT count.

#### Scenario: Failed analysis counts
- **WHEN** the agent fails to answer for a document
- **THEN** the account's count for today goes up by one

#### Scenario: AI turned off
- **WHEN** AI is turned off in the settings and a document is processed
- **THEN** the text is extracted and the account's count does not change

### Requirement: Day boundary

A day SHALL run from midnight to midnight in the Europe/Berlin time zone. Counts MUST survive restarts of the server.

#### Scenario: New day
- **WHEN** an account reached its limit at 23:50 Berlin time
- **THEN** it can be analyzed again from 00:00 Berlin time

#### Scenario: Restart
- **WHEN** the server restarts after an account had 15 analyses today
- **THEN** the account's count for today is still 15

### Requirement: Over the limit, documents wait

A document whose account has reached its limit SHALL keep its extracted text and wait for analysis instead of
failing. Waiting documents MUST be analyzed on later days, oldest first, within each day's limit.

#### Scenario: Document waits
- **WHEN** an account has reached its limit and uploads a document
- **THEN** the text is extracted, the document is shown as waiting for AI analysis, and it is not marked failed

#### Scenario: Next day
- **WHEN** a new day starts and an account has 30 waiting documents and a limit of 20
- **THEN** its 20 oldest waiting documents are analyzed that day and the other 10 keep waiting

#### Scenario: Waiting survives a restart
- **WHEN** the server restarts while documents are waiting for analysis
- **THEN** they are still waiting afterwards and are not marked failed

#### Scenario: Grant raises the waiting rate
- **WHEN** an account with waiting documents is granted `ai.raised`
- **THEN** documents are analyzed up to the raised limit, starting the same day

#### Scenario: Deleted while waiting
- **WHEN** a person deletes a document that is waiting for analysis
- **THEN** it is not analyzed and does not count

### Requirement: Usage is visible

The account information SHALL show the account's daily limit, how many analyses it has used today, how many of its
documents are waiting, and when the count starts again.

#### Scenario: Account sees its usage
- **WHEN** an account with 12 of 20 analyses used and 3 waiting documents requests its account information
- **THEN** the response shows a limit of 20, 12 used, 3 waiting and the next midnight Berlin time as reset
