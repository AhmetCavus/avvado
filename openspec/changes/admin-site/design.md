# Design

## Context

- Before this change, the site is one Vite workspace, `app/`, with one entry (`index.html` → `src/main.tsx`). `App.tsx` adds the operator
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

### 1. A workspace of its own: `admin/`

The admin site is a fifth workspace, `admin/` (`@avvado/admin`), next to `app/`, `server/` and `shared/`, with its own
`index.html`, Vite config (dev server on port 5187, `npm run dev:admin`), `package.json` and `tsconfig.json`. `app/` is
the main site only. The two sites share nothing but `@avvado/shared` (types) and the API.

Alternatives: one `app/` workspace with two entries and two builds would avoid copies, but keeps operator and main-site
code in one folder, and every change risks mixing them. Moving the common React code into `shared/` would put React
into a package the server also uses; a sixth `ui/` workspace would add a folder for a few hundred lines.

### 2. Operator pages move to `admin/`, the common code is copied

The operator features move into `admin/src/features/`: `settings`, `onboarding` (setup and `SetupGuard`),
`document-sources`, `processing`, and `accounts` (`AccountsPage` with the admin calls from `features/access/accessApi`).
`app/src/features/access/AccessPage` and everything else stay in `app/`.

The admin site gets its own copy of only what it uses, like llmon's admin: the theme and styles, the shell, page and
badge components, the language and theme preferences, the API client, sign-in and session, and its own `en.ts`/`de.ts`
with only its texts. The legal pages stay on the main site; the admin footer links to them there.

The separation is checked, not only intended: `scripts/check-sites.mjs` (`npm run check:sites`, part of the root
`npm test`) fails if a file of one site imports the other site's folder or package, and builds both sites to fail if
the main site's built code contains strings unique to operator pages (for example "Allowed SMB hosts"), or the admin
site's lacks them (so the markers stay current).

### 3. Sign-in per site

Each site has its client id in its own `auth.ts`: `avvado-web` in `app/`, `avvado-admin` in `admin/`. The admin
site's own `SessionContext`:
- restores the session on every path except `/no-permission`, once per tab (`avvado-admin.signedOut`);
- on `handleRedirect` returning `{ status: "error", error: "access_denied" }`, remembers the refusal in
  `sessionStorage` (`avvado-admin.refused`) and shows `/no-permission`. A reload shows that page again instead of
  going back to yappio-auth (spec: "Refused account is not retried in a loop"). The page links to the main site,
  offers "Try again" (clears the flag and calls `signIn`, for after root has given the role), and links to the
  account page on yappio-auth for signing out to use another account. yappio-client's `signIn` has no `prompt`
  option, so the admin site cannot force the login form itself;
- without a session, sends the person to yappio-auth once; a failed sign-in shows a page with "Sign in".

The main site's session stays as it was.

### 4. A 403 on the admin site ends the session

The admin site's `requestJson` raises a typed `ForbiddenError` on 403 and tells its `SessionContext`, which forgets
the account, remembers the refusal and shows `/no-permission`. Every route the admin site calls is an operator route,
where 403 means "not an operator" (the role check in `requireOperator()` and `operatorsOnly`). The main site's client
is unchanged: a 403 shows its message on the page (for example a refused capability).

Alternative: check the role of `GET /api/account` on every navigation. That costs a request per page and still
misses a demotion between two navigations, which the 403 catches.

### 5. Way from the main site

The main site's shell shows an "Admin site" item with an external-link icon for operators, linking to
`VITE_ADMIN_URL` (default `https://avvado-admin.yappai.de`; build argument like `VITE_API_URL`). The old operator
paths need no redirect of their own: the main site's catch-all route already sends unknown paths to the dashboard.
The admin site's shell links back to the main site.

### 6. Docker: an image per site

`docker/web.Dockerfile` keeps building the main site (`app/`) and gets the build argument `VITE_ADMIN_URL`; a new
`docker/admin.Dockerfile` builds `admin/` with `VITE_WEB_URL`. Both images use the existing `nginx.conf` template: the
CSP's `connect-src` already allows the API and yappio-auth, and the SPA fallback works the same. A template variable
sets `X-Robots-Tag`: `noindex, nofollow` on the admin site. A new compose service `admin` (`avvado-admin`) builds from
`admin.Dockerfile`, with the same health check and the `dev-proxy` network. Every image's `npm ci` copies all
workspaces' `package.json`, `admin/` included.

`ALLOWED_ORIGINS` becomes `${AVVADO_WEB_URL:-https://avvado.yappai.de},${AVVADO_ADMIN_URL:-https://avvado-admin.yappai.de}`;
the server's development default adds `http://localhost:5187`.

### 7. Copy

The main site gets "Admin site" in its navigation texts and loses the accounts texts. The admin site's `en.ts`/`de.ts`
hold its navigation, sign-in, the no-permission page, the capabilities and the accounts texts, German with "du", like
the access texts. The moved pages keep their texts.

## Risks / Trade-offs

- [The admin site is unreachable until the operator holds `admin` for avvado; every account starts as `user`, and only
  root can change that] → The migration plan makes the role step first and checks it before the main site loses
  its operator pages.
- [The new hostname needs a route in the `infra` repository and must be covered by the tunnel for `*.yappai.de`] →
  Deploy and check the admin site (step 4 below) before the main site changes, so operators never have neither.
- [A main-site file starts importing an operator page, or the sites import each other] → `check:sites` fails.
- [The copied theme, styles and shell drift apart] → Accepted for the separation; a change to the look is made in both
  sites. The copies are small and named the same in both.
- [A 403 on the admin site that is not about the role would sign the operator out] → Every admin-site route is an
  operator route whose only 403 is the role check; a new route with another 403 must not be added there without
  changing decision 4.
- [Two images build separately] → Acceptable: both are small Vite builds.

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
