# smb-connection-security Specification

## Purpose

Keeps SMB connections from reaching hosts operators have not approved and keeps SMB passwords secret, once accounts
other than operators can connect avvado to SMB shares.

## Requirements

### Requirement: SMB host allowlist

Operators SHALL maintain a list of allowed SMB hosts in the settings, as host names or IP addresses. Matching MUST be
exact and ignore case. The list starts empty.

#### Scenario: Operator adds a host
- **WHEN** an operator adds `nas.local` to the allowlist
- **THEN** the settings show `nas.local` as an allowed host

#### Scenario: Invalid entry
- **WHEN** an operator adds an entry containing a path, a port or a wildcard, such as `nas.local/share`
- **THEN** the settings are not saved and the entry is reported as invalid

### Requirement: Non-operators connect only to allowed hosts

Every SMB connection made for an account that is not an operator SHALL be refused unless its host is on the
allowlist. This covers connection tests, listing, scanning and fetching files. Operators are not bound by the list.

#### Scenario: Host not allowed
- **WHEN** an account with `smb.sources` tests the path `//192.168.1.1/admin`, and that host is not on the list
- **THEN** no connection is made and the test reports that the host is not allowed

#### Scenario: Host allowed
- **WHEN** an account with `smb.sources` tests `//NAS.local/scans`, and `nas.local` is on the list
- **THEN** the connection is attempted

#### Scenario: Empty list
- **WHEN** the allowlist is empty and an account that is not an operator makes any SMB request
- **THEN** the request is refused and names the empty allowlist as the reason

#### Scenario: Host removed later
- **WHEN** an operator removes a host from the list while accounts have sources on it
- **THEN** those sources are no longer connected to for accounts that are not operators

### Requirement: No fallback to installation credentials

An SMB connection made for an account that is not an operator SHALL use only credentials that account entered. It
MUST NOT fall back to the installation's shared SMB credentials from the settings or the environment.

#### Scenario: Source without own credentials
- **WHEN** an account with `smb.sources` has a source without a username and password
- **THEN** no connection is made and the source reports missing credentials

### Requirement: SMB passwords are encrypted at rest

SMB passwords, both of sources and of the installation settings, SHALL be stored encrypted with a key that is not
stored in the database. Without that key configured, the system MUST refuse to store a new SMB password.

#### Scenario: Stored password is not readable in the database
- **WHEN** a source is saved with an SMB password
- **THEN** the stored record does not contain the password in plain text

#### Scenario: Missing key
- **WHEN** the encryption key is not configured and someone saves a source with an SMB password
- **THEN** the request fails with a message that SMB passwords cannot be stored, and nothing is saved

### Requirement: Existing plaintext passwords are migrated

On start with the key configured, the system SHALL encrypt every SMB password still stored in plain text. Without
the key, it MUST keep them unchanged and log a warning.

#### Scenario: Migration on start
- **WHEN** the server starts with the key configured and a source holds a plaintext SMB password
- **THEN** afterwards the stored password is encrypted and connections with it still work

### Requirement: SMB passwords are never sent to the client

No API response SHALL contain an SMB password, plain or encrypted. Responses MUST only say whether a password is set.
Saving without a password field MUST keep the stored one, and an empty value MUST remove it.

#### Scenario: Reading a source
- **WHEN** the owner of a source with a password requests it
- **THEN** the response says a password is set and contains no password

#### Scenario: Operator reads the settings
- **WHEN** an operator requests the settings while a shared SMB password is stored
- **THEN** the response says a password is set and contains no password

#### Scenario: Editing without retyping
- **WHEN** the owner changes only the label of a source and sends no password field
- **THEN** the stored password stays unchanged

#### Scenario: Removing the password
- **WHEN** the owner saves the source with an empty password
- **THEN** the source no longer has a password

### Requirement: SMB passwords stay out of logs

SMB passwords SHALL NOT appear in logs or error messages, including messages relayed from the SMB client.

#### Scenario: Failed connection
- **WHEN** an SMB connection fails and the error is logged and returned
- **THEN** neither the log nor the response contains the password
