# Spec Delta

## Purpose

Gives operators their own site for running the installation and managing accounts, separate from the site every
account uses, so operator pages are refused at sign-in rather than only hidden.

## ADDED Requirements

### Requirement: Separate admin site

avvado SHALL serve a separate admin site at its own address (`https://avvado-admin.yappai.de` in production). It SHALL
sign people in through yappio-auth with avvado's admin client and call the same avvado API as the main site.

#### Scenario: Operator opens the admin site
- **WHEN** an account with the role `admin` or `root` for avvado opens the admin site
- **THEN** it is sent to yappio-auth, signs in, and comes back to the admin site signed in

#### Scenario: Session survives a reload
- **WHEN** a signed-in operator reloads a page of the admin site
- **THEN** the session is restored and the same page is shown, without asking for the password again

### Requirement: Only operators sign in to the admin site

The admin site SHALL be usable only by accounts with the role `admin` or `root` for avvado. An account that yappio-auth
refuses for the admin client SHALL see a page saying it has no permission for the admin site, with a link to the main
site, and no admin page.

#### Scenario: User is refused
- **WHEN** an account with the role `user` for avvado signs in on the admin site
- **THEN** yappio-auth refuses it, and the admin site shows that the account has no permission, with a link to the main site

#### Scenario: Refused account is not retried in a loop
- **WHEN** a refused account reloads the admin site
- **THEN** the no-permission page is shown again instead of an endless round trip to yappio-auth

### Requirement: Losing the role ends the admin session

When the API answers a request from the admin site with 403 because the account is no longer an operator, the admin
site SHALL end the session and show the no-permission page.

#### Scenario: Role taken away during a session
- **WHEN** root changes an operator's role for avvado to `user` while that operator has the admin site open, and the
  operator then loads a page that calls the API
- **THEN** the admin site shows the no-permission page and no operator data

### Requirement: Operator pages on the admin site

The admin site SHALL offer the operator pages: setup, settings, the installation's document sources, processing jobs
with their analyses, and accounts with their grants and open capability requests. Their behavior SHALL be what it was
on the main site.

#### Scenario: Setup is not finished
- **WHEN** an operator opens the admin site while avvado's setup is not complete
- **THEN** the setup page is shown, and the other installation pages lead to it until setup is complete

#### Scenario: Accounts do not wait for setup
- **WHEN** an operator opens the accounts page while setup is not complete
- **THEN** the accounts page is shown

#### Scenario: Approving a request on the admin site
- **WHEN** an operator approves an account's open request for `ai.raised` on the accounts page
- **THEN** the account holds `ai.raised`, and the request no longer appears as open

### Requirement: Main site serves no operator pages

The main site SHALL NOT serve the operator pages, for any account. Addresses that used to lead to them SHALL lead to
the dashboard. The code the main site sends to browsers SHALL NOT contain the operator pages.

#### Scenario: Operator opens an old address
- **WHEN** an operator opens `/settings` on the main site
- **THEN** the dashboard is shown

#### Scenario: Main site code
- **WHEN** the main site's built files are searched for the settings, setup, sources, processing and accounts pages
- **THEN** none of them is found

### Requirement: Way from the main site to the admin site

For an operator, the main site SHALL show a link to the admin site in its navigation. Accounts that are not
operators SHALL NOT see that link.

#### Scenario: Operator follows the link
- **WHEN** an operator selects the admin-site link on the main site
- **THEN** the admin site opens

#### Scenario: User sees no link
- **WHEN** an account with the role `user` uses the main site
- **THEN** no admin-site link is shown

### Requirement: The API accepts requests from the admin site

The avvado API SHALL accept browser requests from the admin site's origin, in addition to the main site's. It SHALL
keep refusing operator routes to accounts that are not operators, whichever site the request comes from.

#### Scenario: Admin site calls the API
- **WHEN** the admin site in a browser requests the settings with an operator's token
- **THEN** the browser lets the request through and the settings are returned

#### Scenario: User's token is refused on operator routes
- **WHEN** a request with the token of an account with the role `user` reaches an operator route
- **THEN** the API refuses it with 403
