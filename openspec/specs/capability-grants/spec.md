# capability-grants Specification

## Purpose

Lets operators give single, named capabilities to single accounts, so features too risky or costly for everyone can
be opened to trusted people without making them operators.

## Requirements

### Requirement: Grantable capabilities

The system SHALL define a fixed set of grantable capabilities: `smb.sources` (use SMB paths of one's own) and
`ai.raised` (a higher daily AI analysis limit). A grant request or grant naming any other capability MUST be rejected.

#### Scenario: Unknown capability is rejected
- **WHEN** an operator grants `settings.write` to an account
- **THEN** the request fails with a validation error and no grant is stored

#### Scenario: Known capability is accepted
- **WHEN** an operator grants `smb.sources` to an account
- **THEN** the grant is stored for that account

### Requirement: Operator-only features cannot be granted

Local server paths, the processing queue, the settings, the SMB host allowlist and the management of grants SHALL stay
available to operators (`admin`, `root`) only. No grant MUST unlock any of them.

#### Scenario: Granted user cannot reach a local path
- **WHEN** an account with `smb.sources` creates a source with a local server path such as `/documents`
- **THEN** the request is rejected and no source is stored

#### Scenario: Granted user cannot open the settings
- **WHEN** an account with every grantable capability requests the settings
- **THEN** the request is refused as forbidden

### Requirement: Operators hold every capability

Operators SHALL be treated as holding every grantable capability, without a stored grant.

#### Scenario: Operator uses an SMB feature without a grant
- **WHEN** an operator without stored grants uses a feature that requires `smb.sources`
- **THEN** the request is allowed

### Requirement: Features check the grant on every request

A feature gated by a capability SHALL be refused, on every request, to an account that is not an operator and does
not hold that capability at that moment.

#### Scenario: Request without the grant
- **WHEN** a signed-in account without `smb.sources` calls an endpoint that requires it
- **THEN** the request is refused as forbidden

#### Scenario: Revoked grant takes effect immediately
- **WHEN** an operator revokes `smb.sources` from an account
- **THEN** the account's next request to a feature that requires it is refused, without signing in again

### Requirement: Revoking keeps the account's data

Revoking a grant SHALL stop the features behind it for that account and MUST NOT delete the account's documents,
sources or other records.

#### Scenario: Sources stay after revoke
- **WHEN** `smb.sources` is revoked from an account that has SMB sources
- **THEN** its sources are no longer scanned or connected to, and they still exist when the grant is given again

### Requirement: Known accounts

The system SHALL record an account when it signs in to avvado, with its id, name, email and the time it was last
seen. Operators SHALL be able to list these accounts with their grants and open requests.

#### Scenario: New account appears after first sign-in
- **WHEN** a person who has never used avvado signs in for the first time
- **THEN** their account appears in the operators' account list

#### Scenario: Account that never signed in
- **WHEN** an operator tries to grant a capability to an account id that has never signed in to avvado
- **THEN** the request fails with not found

### Requirement: Account deletion removes grants

When an account is deleted in yappio-auth or leaves avvado, the system SHALL delete its known-account record, grants
and requests along with its other records.

#### Scenario: Deleted account
- **WHEN** yappio-auth reports an account as deleted
- **THEN** no known-account record, grant or request remains for that account id

### Requirement: Accounts see their own grants

The account information returned to a signed-in person SHALL list the capabilities they currently hold, so the site
offers only the features they can use.

#### Scenario: Account info with a grant
- **WHEN** an account holding `smb.sources` requests its account information
- **THEN** the response lists `smb.sources` among its capabilities

#### Scenario: Operator account info
- **WHEN** an operator requests their account information
- **THEN** the response lists every grantable capability

### Requirement: Requesting a capability

A signed-in account that is not an operator SHALL be able to request a capability it does not hold, with an optional
note of up to 500 characters. It MUST NOT have more than one open request per capability.

#### Scenario: Request is shown to operators
- **WHEN** an account requests `smb.sources` with the note "Scans on my NAS"
- **THEN** operators see the open request with that note in the account list

#### Scenario: Duplicate request
- **WHEN** an account requests `smb.sources` while its earlier request is still open
- **THEN** no second request is stored and the existing one is returned

### Requirement: Resolving a request

Operators SHALL approve or decline an open request. Approving stores the grant. Declining closes the request without
a grant, and the account MAY request again later.

#### Scenario: Approve
- **WHEN** an operator approves an open `ai.raised` request
- **THEN** the account holds `ai.raised` and the request is no longer open

#### Scenario: Decline
- **WHEN** an operator declines an open request
- **THEN** the account holds no new grant and can file a new request

### Requirement: Grant history

Each grant SHALL record who granted it and when. Revoking SHALL remove the grant.

#### Scenario: Grant shows its origin
- **WHEN** an operator lists an account's grants
- **THEN** each grant shows the granting operator and the time it was given
