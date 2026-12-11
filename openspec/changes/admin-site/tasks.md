# Tasks

## 1. The admin workspace

- [x] 1.1 Add the workspace `admin/` (`@avvado/admin`: `package.json`, `index.html`, `vite.config.ts` with the dev server on port 5187, `tsconfig.json`, `.env.example`) to the root workspaces, `npm run build`, `npm run typecheck` and `npm run dev:admin`; verify `npm run build -w admin` writes `admin/dist/index.html` with its own entry script, and `npm run typecheck` passes for all workspaces
- [x] 1.2 Give `admin/` its own copy of what it uses from the main site (theme, styles, shell, page and badge components, preferences, API client, `fill`, `useLoaded`, access constants) and its own `auth.ts` with the client id `avvado-admin`; verify the built admin site contains `"avvado-admin"` and not `"avvado-web"`, and the main site the other way round

## 2. Session per site

- [x] 2.1 Give the admin site its own `SessionContext`: restore on every path but `/no-permission`, flags `avvado-admin.signedOut` and `avvado-admin.refused`, and one redirect to yappio-auth without a session; leave the main site's session as it is; verify the main site's session code is unchanged from `main`
- [x] 2.2 Make the admin site's `requestJson` raise a `ForbiddenError` on 403 and tell the session; leave the main site's client as it is, so its pages keep showing the server's message; verify the main site's API client is unchanged from `main`
- [x] 2.3 Add the admin site's `en.ts`/`de.ts` (navigation, sign-in, no-permission page, capabilities, accounts) and the "Admin site" text to the main site's, removing its accounts texts; verify `npm run typecheck` (both locales of each site have the same keys)

## 3. Admin site

- [x] 3.1 Move `features/settings`, `features/onboarding`, `features/document-sources`, `features/processing` and `AccountsPage` with its API calls from `app/src/` to `admin/src/features/`, keeping `AccessPage` and its calls in `app/`; verify `npm run typecheck` and that neither site imports the other
- [x] 3.2 Build the admin `App`: routes for setup, settings, sources, processing and processing details behind `SetupGuard`, accounts outside it, the shell navigation for these pages with a link back to the main site, and a footer linking to the main site's legal pages; verify each page opens in `npm run dev:admin` signed in as an operator
- [x] 3.3 Add the no-permission page and wire the refusal (remember it per tab, show the page on reload, "Try again", link to the main site and to the yappio-auth account page) and the 403 (forget the account, show the page); verify with a `user` account that the admin site shows the page and does not loop on reload

## 4. Main site without operator pages

- [x] 4.1 Remove the operator routes and navigation items from `App.tsx` and `AvvadoShell`, and add the "Admin site" item for operators linking to `VITE_ADMIN_URL` (default `https://avvado-admin.yappai.de`); verify an operator sees the link and opening `/settings` shows the dashboard, and a `user` account sees no link
- [x] 4.2 Add `scripts/check-sites.mjs` (`npm run check:sites`, run from the root `npm test`): it fails if a file of one site imports the other site, or if the built main site contains texts unique to operator pages such as "Allowed SMB hosts" (and if the admin site lacks them); verify it passes, and fails when `app/` imports from `admin/` and when the main site routes to a settings page again

## 5. Deployment

- [x] 5.1 Add `docker/admin.Dockerfile` (builds `admin/`, nginx with `X-Robots-Tag: noindex, nofollow`, build argument `VITE_WEB_URL`); give `web.Dockerfile` the build argument `VITE_ADMIN_URL`; add `admin/package.json` to every image's `npm ci`; verify both images build and each serves its own `index.html` with its own client id
- [x] 5.2 In `docker/docker-compose.yml`, add the `admin` service (`avvado-admin`, `docker/admin.Dockerfile`, health check, `dev-proxy`), and extend `ALLOWED_ORIGINS` with `${AVVADO_ADMIN_URL:-https://avvado-admin.yappai.de}`; add the admin site's origins to the server's development default in `config/env.ts`; verify `docker compose config` shows both services and the API's two origins
- [x] 5.3 Add the `avvado-admin` router and service to `docker/traefik.yml`, and prepare the same change for `infra/traefik/dynamic/avvado.yml` in the `infra` repository; verify `docker/traefik.yml` matches the prepared `infra` change
- [x] 5.4 Update the README (the two sites and their folders, the admin address, that roles are given by root on `https://auth.yappai.de/administration`, `npm run dev:admin`, `check:sites`, the new compose service) and `.env copy.example` (`AVVADO_ADMIN_URL`); verify the documented commands run as written

## 6. Integration checks on the running sites

- [ ] 6.1 Root gives the operator account the role `admin` for avvado; verify `/api/account` on the main site answers `isOperator: true` after signing in again
- [ ] 6.2 After deploying the API, the `infra` route and the admin container: an operator signs in on `https://avvado-admin.yappai.de`, a `user` account is refused with the no-permission page, and demoting the operator during a session shows the no-permission page on the next API call; verify each against the `admin-site` spec scenarios
- [ ] 6.3 Moved from `access-grants` 6.2 and 6.3: a `user` account requests `ai.raised` with a note on the main site's Access page; the operator sees it on the admin site's accounts page, approves it, and the account then shows the capability as held and the raised limit; verify both pages show those states
- [ ] 6.4 Moved from `access-grants` 6.4: with the daily AI limit set to 0 on the admin site, a `user` account uploads a document; verify the main site shows "Waiting for AI" in the list and the notice on its page, and that setting the limit back lets it be read within a few seconds
- [ ] 6.5 Moved from `access-grants` 6.5: save the settings on the admin site with an SMB password, reload, save other settings without retyping it; verify the field shows "set", and a source test still connects
- [ ] 6.6 Moved from `access-grants` 7.2: with a low limit, a `user` account goes past it, is granted `ai.raised` and continues, and a revoke applies to the next upload; verify document statuses and `aiUsage` along the way
- [ ] 6.7 Deploy the main site without operator pages; verify an operator on the main site sees the "Admin site" link and no operator pages, and `check:sites` passes on the deployed commit

## Workflow follow-up

- `AVVADO_SECRET_KEY` must be set in `server/.env` before 6.5 (saving an SMB password needs it).
- Archive the change once implemented and reviewed (`/opsx:archive`).
- `smb-auto-scan` adds personal SMB paths for accounts with `smb.sources` to the main site.
