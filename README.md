# avvado

avvado reads PDFs and lets an agent suggest a title, summary, tags and to-dos. Everyone who
registers collects their own archive. It belongs to the family of ellma, assma and llmon, and was
called Yappado before.

| Part         | Folder        | Container           |
| ------------ | ------------- | ------------------- |
| Web site     | `app/`        | `avvado-web`        |
| Admin site   | `admin/`      | `avvado-admin`      |
| API (Yappio) | `server/`     | `avvado-api`        |
| PDF text     | `ocr-bridge/` | `avvado-ocr-bridge` |
| Database     |               | `avvado-mongo`      |

## Accounts and archives

People sign in on [yappio-auth](https://auth.yappai.de), where anyone can register. Every record
carries the account's id as `ownerId`, and each person sees only their own. Uploaded PDFs are stored
in avvado's database. Deleting the account, or leaving avvado, deletes the archive.

A new model with an `ownerId` belongs in `server/app/platform/owned.ts`; a test checks this.

Limits per account: 10 MB per PDF, 100 documents, 20 uploads a day
(`server/app/features/documents/document.routes.ts`).

## Admin site

Operators run the installation on their own site, [avvado-admin.yappai.de](https://avvado-admin.yappai.de): setup,
folder sources, the processing queue, the settings, and the accounts with their grants and requests. These reach the
server's own files, so only the roles `admin` and `root` for avvado can sign in there; yappio-auth refuses everyone
else with its `avvado-admin` client. A folder's documents go to the archive of whoever set it up. On the main site,
operators see a link to it.

Every account starts with the role `user`. Root gives an account the role `admin` for avvado on
[auth.yappai.de/administration](https://auth.yappai.de/administration) (root only, with a second factor, signed in
within the last 15 minutes); the account then signs in again.

In the processing queue, an operator can:
- **Run again:** on a job's review page, read the document again. Text extraction and AI analysis run again under the
  same job and count against the daily limit like a first run. AI to-dos are replaced; to-dos a person made stay.
  It is refused while the document is being read, after it was deleted, or when its file is gone.
- **Delete document:** after a confirmation, remove the document with its stored PDF, analysis, to-dos and jobs,
  the same as deleting it on the main site. The file in a source folder or SMB share is never touched, and a
  folder file is not read again unless it changes.
- **Remove from queue / Clear completed:** remove only job records, after a confirmation. The documents stay.

The main site loads its data again whenever it becomes visible, so a document deleted elsewhere disappears from an
open PWA when the person returns to it.

The admin site is its own workspace, `admin/`, with its own copy of the theme, shell, session and API client; it
shares only `@avvado/shared` with the main site. Neither site may import the other, and the main site's built code
must not contain an operator page: `npm test` checks both (`npm run check:sites`). Copy `admin/.env.example` to
`admin/.env` for development.

## SMB passwords

avvado stores SMB passwords sealed with `AVVADO_SECRET_KEY` from `server/.env`, and never sends them back to the
site. Create the key once and keep a copy apart from the database backups:

```bash
openssl rand -base64 32
```

Without the key, avvado refuses to store SMB passwords. On start it seals passwords that are still stored in plain
text, and it warns if the key is missing. If the key is lost, documents are unaffected, but every stored SMB password
has to be entered again.

## AI

Connect an agent named `reader` to avvado in Yappai Host (app details, **Agents**). Without it, or
with AI turned off in the settings, avvado extracts text only. It reads documents from strangers, so
use an agent without access to private data.

## Development

```bash
npm install
npm run dev        # site on http://localhost:5186, API on http://localhost:8080
npm run dev:admin  # admin site on http://localhost:5187
npm test
npm run typecheck
```

Copy `.env copy.example` to `server/.env` and `app/.env.example` to `app/.env` first. Both `.env` files stay out
of git.

Signing in locally needs a local yappio-auth that knows `http://localhost:5186/auth/callback` (and
`http://localhost:5187/auth/callback` for the admin site). Set
`VITE_AUTH_ISSUER` for the site and `AUTH_ISSUER` for the API to its address.

## Release

1. Deploy yappio-auth with avvado in its `clients.ts` and `themes/avvado`.
2. Route `avvado.yappai.de`, `avvado-admin.yappai.de` and `avvado-api.yappai.de`: copy `docker/traefik.yml` to
   `infra/traefik/dynamic/avvado.yml`.
3. `docker compose --env-file server/.env -f docker/docker-compose.yml up -d --build` (the services `web` and `admin`
   are the two sites, from `docker/web.Dockerfile` and `docker/admin.Dockerfile`).
