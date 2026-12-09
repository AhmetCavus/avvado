# Design

## Context

- The site is one Vite workspace, `app/`, with one entry (`index.html` → `src/main.tsx`). `App.tsx` adds the operator
  routes (`/setup`, `/processing`, `/processing/:id`, `/sources`, `/settings`, `/accounts`) only when
  `account.isOperator`; `AvvadoShell` adds their navigation items the same way. Everything else is shared by every
  page: the design system, `PreferencesProvider` (theme, language, copy), the session and the API client.
- Sign-in: `src/auth/auth.ts` creates one yappio-client `auth` with the fixed client id `avvado-web`.
  `SessionContext` handles the redirect, restores the session once per tab (flag `avvado.signedOut` in
  `sessionStorage`) and loads `GET /api/account`. `requestJson` retries once on 401.
- yappio-auth registers `avvado-admin` (kind `admin`) with the redirect URI
  `https://avvado-admin.yappai.de/auth/callback` and the same resource as `avvado-web`
  (`https://avvado-api.yappai.de`). An admin client admits only `admin` and `root` and never creates a membership;
  others come back with `access_denied`. Roles are checked at every token, so a demotion shows with the next token.
- Deployment: `docker/web.Dockerfile` builds the site and ends in an unnamed nginx stage; the compose service `web`
  (`avvado-web`) uses it without a target. The API reads `ALLOWED_ORIGINS` (comma-separated) from the compose
  environment, today only `${AVVADO_WEB_URL}`. The live Traefik routes are in the separate `infra` repository
  (`infra/traefik/dynamic/avvado.yml`); `docker/traefik.yml` in this repository mirrors them.
- llmon's admin site is a separate workspace of about 370 lines that shares nothing with its main site. avvado's
  operator pages are several thousand lines and use the main site's design system, session, API client and copy.
- The site has no automated tests; the server has `node --test`.

## Goals / Non-Goals

**Goals:**
- Operator code reaches only the admin site's browsers; the main site's bundle cannot import it by accident.
- One copy of the design system, session, API client and copy for both sites.
- Both sites deploy and roll back independently, from one Dockerfile.

**Non-Goals:**
- No change to the API's routes, controllers, role checks or data.
- No people or role administration in avvado: roles stay on yappio-auth (root's `/administration`).
- No new visual design for the admin site; it uses the existing shell and pages.
- Personal SMB paths for accounts with `smb.sources` (that is `smb-auto-scan`).

## Decisions

### 1. One workspace, two entries, two builds

`app/` gets a second entry, `admin.html` → `src/admin/main.tsx`. `npm run build -w app` runs two Vite builds: the main
site from `index.html` into `dist/web`, and with `--mode admin` from `admin.html` into `dist/admin`. Each build has a
single entry, so each bundle contains only what its entry imports. The dev server serves the main site on port 5186;
`npm run dev:admin -w app` serves the admin site on 5187.

Alternatives: a separate `admin/` workspace like llmon's would need the design system, session, API client and copy
either copied or imported across workspaces; that suits llmon's small panel, not avvado's operator pages. One
multi-page build (both HTML files as inputs of one build) would share chunks between the sites and put both sites'
files in each container.

### 2. Operator pages move under `src/admin/`

`src/admin/` holds the admin entry, its `AdminApp` routes, its shell navigation and the no-permission page. The
operator features move into it: `features/settings`, `features/onboarding` (setup and `SetupGuard`),
`features/document-sources`, `features/processing`, and `AccountsPage` with its API calls from `features/access`.
`features/access/AccessPage` and everything else stay where they are, shared or main-site only.

The rule "the main site never imports `src/admin/`" is checked, not only intended: a script (`check:bundles`) builds
both sites and fails if `dist/web` contains strings unique to operator pages (for example "Allowed SMB hosts") or if
any file outside `src/admin/` imports from `@/admin`. It runs in `npm test` for the app.

Alternative: keep the folders and only switch routes per build. That works for tree-shaking, but nothing would
show when a shared file starts importing an operator page.

### 3. The site's identity comes from the build

`auth.ts` takes the client id from `import.meta.env.VITE_AUTH_CLIENT_ID` (`avvado-web` by default, `avvado-admin` in
`.env.admin`), and the session's sessionStorage flags are keyed per client id, so the two sites on two origins never
read each other's flags (they could not anyway, but the code stays honest when both run on `localhost`).

`SessionProvider` takes its differences as props instead of growing a second copy:
- `publicPaths`: the main site keeps its landing, login, signup and legal pages; the admin site has only
  `/no-permission`, so it restores the session on every other path.
- `onRefused`: called when `handleRedirect` returns `{ status: "error", error: "access_denied" }`. The admin site
  remembers the refusal in `sessionStorage` (`<client id>.refused`) and shows `/no-permission`. A reload shows that
  page again instead of going back to yappio-auth (spec: "Refused account is not retried in a loop"). The page links
  to the main site, offers "Try again" (clears the flag and calls `signIn`, for after root has given the role), and
  links to the account page on yappio-auth for signing out to use another account. yappio-client's `signIn` has no
  `prompt` option, so the admin site cannot force the login form itself.

### 4. A 403 on the admin site ends the session

`requestJson` raises a typed `ForbiddenError` on 403 instead of a generic error. The admin site's `SessionProvider`
listens for it (an `onForbidden` prop): it signs out locally and navigates to `/no-permission`. Every route the
admin site calls is an operator route, where 403 means "not an operator" (the role check in `requireOperator()` and
`operatorsOnly`). On the main site a 403 keeps today's behavior: the page shows the message (for example a refused
capability).

Alternative: check the role of `GET /api/account` on every navigation. That costs a request per page and still
misses a demotion between two navigations, which the 403 catches.

### 5. Way from the main site

The main site's shell shows an "Admin site" item with an external-link icon for operators, linking to
`VITE_ADMIN_URL` (default `https://avvado-admin.yappai.de`; build argument like `VITE_API_URL`). The old operator
paths need no redirect of their own: the main site's catch-all route already sends unknown paths to the dashboard.
The admin site's shell links back to the main site.

### 6. Docker: named stages for both sites

`web.Dockerfile` keeps one builder, which builds both sites, and gets two named nginx stages, `web` and `admin`, each
copying its own `dist` folder. Both use the existing `nginx.conf` template: the CSP's `connect-src` already allows the
API and yappio-auth, and the SPA fallback works the same. The admin stage adds `X-Robots-Tag: noindex`. The compose
service `web` gets `target: web`; a new service `admin` (`avvado-admin`) gets `target: admin`, the same build
arguments plus `VITE_AUTH_CLIENT_ID=avvado-admin`, the same health check and the `dev-proxy` network.

`ALLOWED_ORIGINS` becomes `${AVVADO_WEB_URL:-https://avvado.yappai.de},${AVVADO_ADMIN_URL:-https://avvado-admin.yappai.de}`;
the server's development default adds `http://localhost:5187`.

### 7. Copy

New texts (admin navigation, "Admin site", the no-permission page) go into the existing `en.ts` and `de.ts` under
`workspace`, German with "du", like the access texts. The moved pages keep their texts.

## Risks / Trade-offs

- [The admin site is unreachable until the operator holds `admin` for avvado; every account starts as `user`, and only
  root can change that] → The migration plan makes the role step first and checks it before the main site loses
  its operator pages.
- [The new hostname needs a route in the `infra` repository and must be covered by the tunnel for `*.yappai.de`] →
  Deploy and check the admin site (step 4 below) before the main site changes, so operators never have neither.
- [A shared file starts importing an operator page and the main bundle grows it again] → `check:bundles` fails.
- [A 403 on the admin site that is not about the role would sign the operator out] → Every admin-site route is an
  operator route whose only 403 is the role check; a new route with another 403 must not be added there without
  changing decision 4.
- [Two builds take longer in the image build] → Acceptable: both are small Vite builds sharing one `npm ci`.

## Migration Plan

1. Root gives the operator(s) the role `admin` for avvado on `https://auth.yappai.de/administration`; the operator
   signs in to the main site again and checks that `/api/account` says `isOperator: true`.
2. Deploy the API with the new `ALLOWED_ORIGINS` (harmless before the admin site exists).
3. Add the route for `avvado-admin.yappai.de` in `infra` and start the `admin` container.
4. Check the admin site: sign-in as operator, refusal of a `user` account, the pages, and the checks moved from
   `access-grants`.
5. Deploy the main site without operator pages.

Rollback: redeploy the previous `web` image; the main site serves the operator pages again. The admin container and
route can stay or be stopped; the API is unchanged apart from allowing one more origin.
