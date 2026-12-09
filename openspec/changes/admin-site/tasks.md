# Tasks

## 1. Two builds from one workspace

- [ ] 1.1 Add `app/admin.html` and `app/src/admin/main.tsx` (an empty `AdminApp` for now); make `npm run build -w app` run both Vite builds into `app/dist/web` and `app/dist/admin` (admin with `--mode admin` and `admin.html` as its only input), and add `npm run dev:admin -w app` on port 5187; verify both `dist` folders contain an `index.html` with their own entry script, and `npm run typecheck -w app` passes
- [ ] 1.2 Take the yappio-auth client id from `VITE_AUTH_CLIENT_ID` in `src/auth/auth.ts` (default `avvado-web`, `avvado-admin` in `app/.env.admin`) and key the session's sessionStorage flags by it; verify the built `dist/admin` bundle contains `avvado-admin` and `dist/web` does not

## 2. Session per site

- [ ] 2.1 Give `SessionProvider` the props `publicPaths`, `onRefused` and `onForbidden`, with today's behavior as the main site's values; verify the main site still signs in, restores after a reload and signs out (`npm run dev -w app` against the dev API)
- [ ] 2.2 Make `requestJson` raise a `ForbiddenError` on 403 and keep the main site's pages showing its message as before; verify a refused capability request on the Access page still shows the server's message
- [ ] 2.3 Add the de/en texts for the admin navigation, the "Admin site" link and the no-permission page under `workspace` in `en.ts` and `de.ts`; verify `npm run typecheck -w app` (both locales have the same keys)

## 3. Admin site

- [ ] 3.1 Move `features/settings`, `features/onboarding`, `features/document-sources`, `features/processing` and `AccountsPage` with its API calls into `src/admin/`, keeping `AccessPage` and its calls where they are; verify `npm run typecheck -w app` and that no file outside `src/admin/` imports `@/admin`
- [ ] 3.2 Build `AdminApp`: routes for setup, settings, sources, processing and processing details behind `SetupGuard`, accounts outside it, the shell navigation for these pages with a link back to the main site; verify each page opens in `npm run dev:admin -w app` signed in as an operator
- [ ] 3.3 Add the no-permission page and wire `onRefused` (remember the refusal per tab, show the page on reload, "Try again", link to the main site and to the yappio-auth account page) and `onForbidden` (sign out locally, show the page); verify with a `user` account that the admin site shows the page and does not loop on reload

## 4. Main site without operator pages

- [ ] 4.1 Remove the operator routes and navigation items from `App.tsx` and `AvvadoShell`, and add the "Admin site" item for operators linking to `VITE_ADMIN_URL` (default `https://avvado-admin.yappai.de`); verify an operator sees the link and opening `/settings` shows the dashboard, and a `user` account sees no link
- [ ] 4.2 Add `check:bundles` to the app (builds both sites, fails if `dist/web` contains texts unique to operator pages such as "Allowed SMB hosts", or if a file outside `src/admin/` imports `@/admin`) and run it from the root `npm test`; verify it passes, and fails when `App.tsx` imports `SettingsPage` again

## 5. Deployment

- [ ] 5.1 Give `docker/web.Dockerfile` named nginx stages `web` and `admin` (the admin stage adds `X-Robots-Tag: noindex`), and the build arguments `VITE_AUTH_CLIENT_ID` and `VITE_ADMIN_URL`; verify `docker build --target web` and `--target admin` both succeed and each image serves its own `index.html`
- [ ] 5.2 In `docker/docker-compose.yml`, set `target: web` for `web`, add the `admin` service (`avvado-admin`, target `admin`, client id `avvado-admin`, health check, `dev-proxy`), and extend `ALLOWED_ORIGINS` with `${AVVADO_ADMIN_URL:-https://avvado-admin.yappai.de}`; add `http://localhost:5187` to the server's development default in `config/env.ts`; verify `docker compose config` shows both services and the API's two origins
- [ ] 5.3 Add the `avvado-admin` router and service to `docker/traefik.yml`, and prepare the same change for `infra/traefik/dynamic/avvado.yml` in the `infra` repository; verify `docker/traefik.yml` matches the prepared `infra` change
- [ ] 5.4 Update the README (the two sites, the admin address, that roles are given by root on `https://auth.yappai.de/administration`, `npm run dev:admin`, the new compose service) and `.env copy.example` (`AVVADO_ADMIN_URL`); verify the documented commands run as written

## 6. Integration checks on the running sites

- [ ] 6.1 Root gives the operator account the role `admin` for avvado; verify `/api/account` on the main site answers `isOperator: true` after signing in again
- [ ] 6.2 After deploying the API, the `infra` route and the admin container: an operator signs in on `https://avvado-admin.yappai.de`, a `user` account is refused with the no-permission page, and demoting the operator during a session shows the no-permission page on the next API call; verify each against the `admin-site` spec scenarios
- [ ] 6.3 Moved from `access-grants` 6.2 and 6.3: a `user` account requests `ai.raised` with a note on the main site's Access page; the operator sees it on the admin site's accounts page, approves it, and the account then shows the capability as held and the raised limit; verify both pages show those states
- [ ] 6.4 Moved from `access-grants` 6.4: with the daily AI limit set to 0 on the admin site, a `user` account uploads a document; verify the main site shows "Waiting for AI" in the list and the notice on its page, and that setting the limit back lets it be read within a few seconds
- [ ] 6.5 Moved from `access-grants` 6.5: save the settings on the admin site with an SMB password, reload, save other settings without retyping it; verify the field shows "set", and a source test still connects
- [ ] 6.6 Moved from `access-grants` 7.2: with a low limit, a `user` account goes past it, is granted `ai.raised` and continues, and a revoke applies to the next upload; verify document statuses and `aiUsage` along the way
- [ ] 6.7 Deploy the main site without operator pages; verify an operator on the main site sees the "Admin site" link and no operator pages, and `check:bundles` passes on the deployed build

## Workflow follow-up

- `AVVADO_SECRET_KEY` must be set in `server/.env` before 6.5 (saving an SMB password needs it).
- Archive the change once implemented and reviewed (`/opsx:archive`).
- `smb-auto-scan` adds personal SMB paths for accounts with `smb.sources` to the main site.
