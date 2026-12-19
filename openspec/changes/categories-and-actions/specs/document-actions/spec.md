# Spec Delta

## Purpose

Turns what a document asks of its recipient into typed actions with structured fields, such as a payment with amount
and IBAN or a cancellation window with its last day, so they can be listed, sorted and acted on.

## ADDED Requirements

### Requirement: Action types and their fields
avvado SHALL know these action types, each with its own fields: payment, appointment, deadline, cancellation_window,
renewal_expiry, reply_submit, reimbursement and sign_review. Every action SHALL also have a title, a priority and a
status, and MAY have a description.

#### Scenario: Payment fields
- **WHEN** a payment action is read
- **THEN** it can carry amount, currency, IBAN, reference, due date and recurrence (none, monthly, quarterly or yearly)

#### Scenario: Appointment fields
- **WHEN** an appointment action is read
- **THEN** it can carry date and time, place and with whom

#### Scenario: Cancellation window fields
- **WHEN** a cancellation_window action is read
- **THEN** it can carry the last day to cancel and the contract end

#### Scenario: Remaining types
- **WHEN** deadline, renewal_expiry, reply_submit, reimbursement or sign_review actions are read
- **THEN** deadline carries a due date; renewal_expiry the expiry date; reply_submit a due date and recipient;
  reimbursement an amount, currency and where to submit; sign_review a due date

### Requirement: Every action has a main date
Each action that names a date SHALL expose one main date used for sorting and due-soon lists: the due date, the
appointment's date, the last day to cancel, or the expiry date, depending on its type.

#### Scenario: Cancellation sorts by last day to cancel
- **WHEN** a cancellation_window action has last day to cancel 2017-10-13 and contract end 2017-12-13
- **THEN** its main date is 2017-10-13

#### Scenario: Action without a date
- **WHEN** an action names no date
- **THEN** it has no main date and is listed after dated actions

### Requirement: Actions are created from an analysis
When an analysis returns actions, avvado SHALL create one open action per returned action, typed and with only the
fields of its type. Values that do not parse for their field SHALL be left empty and noted as a warning.

#### Scenario: Monthly payment from a contract
- **WHEN** the agent returns a payment of 69.00 EUR, recurrence monthly, due 2016-12-28
- **THEN** the document has an open payment action with amount 69.00, currency EUR, recurrence monthly and main date
  2016-12-28

#### Scenario: Unparseable amount
- **WHEN** the agent returns a payment amount "neunundsechzig"
- **THEN** the action is created without an amount and the analysis lists a warning naming the field

#### Scenario: Reading again replaces AI actions only
- **WHEN** a document is analyzed again
- **THEN** its earlier AI actions are replaced and actions a person created are kept

### Requirement: IBAN is the payee's
A payment action's IBAN SHALL be the account to pay to as written in the document. avvado SHALL NOT fill it with the
recipient's own account, which appears in direct debit mandates.

#### Scenario: Direct debit
- **WHEN** a document says the amount is debited from the recipient's account
- **THEN** the payment action has no IBAN and its description says it is paid by direct debit

### Requirement: Untyped actions remain
To-dos created before this change and to-dos a person creates SHALL stay valid as untyped actions, shown with their
title, description, due date and priority.

#### Scenario: Existing AI to-do after the upgrade
- **WHEN** a document has a to-do created before this change
- **THEN** it is shown as an untyped action with its title, due date and status unchanged

### Requirement: Tax relevance is a document flag
Whether a document matters for a tax return SHALL be a flag on the document, not an action. The agent SHALL suggest it
and a person SHALL be able to change it.

#### Scenario: Tax-relevant receipt
- **WHEN** the agent marks a craftsman's invoice as tax relevant
- **THEN** the document is flagged tax relevant and no action is created for it

#### Scenario: Person clears the flag
- **WHEN** a person turns the flag off on the document page
- **THEN** the document is no longer tax relevant, also after reloading

### Requirement: Actions are shown per type
The main site SHALL show each action as a card for its type with its fields, on the document page and on the to-do
page, and SHALL let a person change its status as today.

#### Scenario: Payment card
- **WHEN** a person opens a document with a payment action
- **THEN** the card shows amount with currency, IBAN, reference, due date and recurrence where present

#### Scenario: Done stays done
- **WHEN** a person marks a typed action as done
- **THEN** it is shown as done on the document page and on the to-do page
