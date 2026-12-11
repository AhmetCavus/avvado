# Proposal

## Why

avvado is the only app on yappio-auth without its own admin site. ellma, assma, llmon, teberru and yappai run one at
`https://<app>-admin.yappai.de`, and yappio-auth already registers the `avvado-admin` client for it. Instead, avvado
hides its operator pages (setup, settings, sources, processing and, since `access-grants`, accounts) in the main site.
Since everyone may create an account, that site is open to every user. Its bundle carries the operator code to all of
them, and the operator pages can only be hidden, not refused at sign-in. The browser checks left over from
`access-grants` (accounts, access, waiting badge, settings) also wait for a place where an operator can sign in.

## What Changes

- A separate admin site at `https://avvado-admin.yappai.de`. It signs in with yappio-auth's `avvado-admin` client,
  which admits `admin` and `root` only, and uses the same avvado API.
- The operator pages move there: setup, settings, the installation's sources, processing jobs and their analyses,
  and accounts with grants and requests. **BREAKING** for operators: `/setup`, `/settings`, `/sources`,
  `/processing` and `/accounts` are no longer served by `https://avvado.yappai.de`.
- The main site keeps everything for every account: dashboard, documents, to-dos and the Access page. For operators
  it shows a link to the admin site instead of the operator pages. Its bundle no longer contains operator pages.
- An account refused by yappio-auth on the admin site (`access_denied`) sees a page saying it has no permission,
  with a link back to the main site. A 403 from the API on the admin site (role taken away) ends the session the
  same way.
- Deployment: an `avvado-admin` container, a Traefik route for `avvado-admin.yappai.de`, and the admin site's origin
  in the API's allowed origins.
- The browser checks moved here from `access-grants` (its tasks 6.2 to 6.5 and 7.2) are done on the new site.
- No API, data or role change: the API keeps checking the role on every request, as it does now.

## Capabilities

### New Capabilities

- `admin-site`: the separate site for operators. Who may sign in to it, which pages it serves, that the main site no
  longer serves them, and how a refused or demoted account is treated.

### Modified Capabilities

None. `capability-grants`, `ai-usage-limits` and `smb-connection-security` describe what operators can do, not on
which site; their requirements stay as they are.

## Impact

- **Admin site (`admin/`, new workspace)**: the operator pages move here from `app/`, with the admin site's own copy
  of the theme, shell, session and API client; it shares only `@avvado/shared` with the main site.
- **Main site (`app/`)**: loses the operator pages, their routes and navigation, and gains the admin-site link.
- **Build and deploy (`docker/`)**: a new `admin.Dockerfile` next to `web.Dockerfile`; a new `admin` service
  in `docker-compose.yml`; `docker/traefik.yml`, and the live route in the separate `infra` repository
  (`infra/traefik/dynamic/avvado.yml`); `ALLOWED_ORIGINS` gains `https://avvado-admin.yappai.de`.
- **Server**: configuration only (allowed origins). Routes, controllers and checks are unchanged.
- **yappio-auth**: nothing to change; the `avvado-admin` client and its redirect URI are registered already.
- **Precondition, outside this repository**: an operator needs the `admin` role for the app `avvado`. Only root can
  give it, on `https://auth.yappai.de/administration` (second factor on, signed in within 15 minutes). Every new
  avvado account starts as `user`.
- **Follow-up**: `smb-auto-scan` will add personal SMB paths for accounts with `smb.sources`; those belong to the
  main site, while the installation's sources stay on the admin site.
