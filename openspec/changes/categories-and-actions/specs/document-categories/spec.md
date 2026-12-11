# Spec Delta

## Purpose

Lets every account sort its documents into its own categories, each of which says which details avvado extracts from
a document and which kinds of actions it expects, so documents become structured records instead of plain text.

## ADDED Requirements

### Requirement: Categories belong to one account
Every category SHALL belong to exactly one account. An account SHALL only see, use and change its own categories, and
deleting an account SHALL delete its categories.

#### Scenario: Another account's category is not visible
- **WHEN** account A lists its categories
- **THEN** no category of account B is in the list

#### Scenario: Using another account's category is refused
- **WHEN** account A sets a document's category to a category id of account B
- **THEN** the API answers 404 and the document keeps its category

#### Scenario: Account deletion removes categories
- **WHEN** an account and everything it has in avvado is deleted
- **THEN** none of its categories remain

### Requirement: Default categories
An account SHALL receive the default categories the first time it needs categories: Employment, Self-employment,
Banking & Finance, Taxes, Insurance, Health, Vehicle, Housing, Contracts & Subscriptions, Government & Legal,
Family & Education, Purchases & Warranty and Other / Unsorted. Each SHALL carry a description, fields and expected
action types.

#### Scenario: First visit seeds defaults
- **WHEN** an account without categories lists its categories
- **THEN** it receives the 13 default categories, all enabled, each with a non-empty description

#### Scenario: Defaults are seeded once
- **WHEN** an account that already has categories lists them again
- **THEN** no default category is added a second time, including one the account has disabled

#### Scenario: Descriptions tell neighbors apart
- **WHEN** the Insurance and Health defaults are read
- **THEN** Insurance's description names policies and premiums, and Health's names treatments, medical bills and
  prescriptions

### Requirement: Other / Unsorted is always available
Every account SHALL have exactly one enabled Other / Unsorted category. It SHALL NOT be disabled or deleted, and it
SHALL be the category of a document whose category was deleted.

#### Scenario: Disabling Other / Unsorted is refused
- **WHEN** an account tries to disable or delete its Other / Unsorted category
- **THEN** the API answers 400 and the category stays enabled

#### Scenario: Deleted category moves documents
- **WHEN** an account deletes a category that two of its documents use
- **THEN** both documents have the Other / Unsorted category and keep their stored details

### Requirement: Category field definitions
A category SHALL define up to 20 fields. Each field SHALL have a key, a label, a type (text, number, amount, date or
boolean) and a required flag. A field's key SHALL NOT change after it is created; its label and required flag MAY.

#### Scenario: Field with an unknown type is refused
- **WHEN** an account saves a field of type "color"
- **THEN** the API answers 400 and the category is unchanged

#### Scenario: Duplicate field keys are refused
- **WHEN** an account saves a category with two fields keyed "policyNumber"
- **THEN** the API answers 400 and the category is unchanged

#### Scenario: Too many fields are refused
- **WHEN** an account saves a category with 21 fields
- **THEN** the API answers 400

#### Scenario: Key stays when the label changes
- **WHEN** an account renames the label of field "policyNumber" to "Vertragsnummer"
- **THEN** documents keep their stored value under "policyNumber" and show it with the new label

### Requirement: Expected action types
A category SHALL list the action types it expects, chosen from the action types avvado knows. The list SHALL guide
the agent and SHALL NOT prevent a person from keeping an action of another type.

#### Scenario: Unknown action type is refused
- **WHEN** an account saves a category expecting the action type "party"
- **THEN** the API answers 400

#### Scenario: Insurance expects its actions
- **WHEN** the default Insurance category is read
- **THEN** it expects payment, cancellation_window, renewal_expiry and reimbursement

### Requirement: Category wizard
Every signed-in account SHALL be able to manage its categories on the main site: re-enable or disable a default,
create its own category, and edit any category's label, description, fields and expected action types.

#### Scenario: Create an own category
- **WHEN** a person creates the category "Pets" with a description and the field "animal" (text)
- **THEN** "Pets" is in the account's category list, enabled, and can be chosen for documents

#### Scenario: Disabled category is not offered
- **WHEN** a person disables Vehicle
- **THEN** Vehicle is not offered for uploads or suggested by the agent, and documents already in Vehicle keep it

#### Scenario: Own category limit
- **WHEN** an account that has 50 categories creates another one
- **THEN** the API answers 400 and names the limit

### Requirement: Legacy categories are removed
The global, folder-based categories (folder name, scan inbox path, import path, cabinet) SHALL no longer exist. They
SHALL be removed when the server starts and SHALL NOT be offered anywhere.

#### Scenario: Global categories are gone after start
- **WHEN** the server starts with global categories stored from an earlier version
- **THEN** those records are removed and no account's category list contains them
