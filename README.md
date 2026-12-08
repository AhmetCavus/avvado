# avvado

avvado reads PDFs and lets an agent suggest a title, summary, tags and to-dos. Everyone who
registers collects their own archive. It belongs to the family of ellma, assma and llmon, and was
called Yappado before.

| Part         | Folder        | Container           |
| ------------ | ------------- | ------------------- |
| Web site     | `app/`        | `avvado-web`        |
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

The roles `admin` and `root` also get folder sources, the processing queue and the settings, because
these reach the server's own files. A folder's documents go to the archive of whoever set it up.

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
npm test
npm run typecheck
```

Copy `.env.example` to `server/.env` and `app/.env.example` to `app/.env` first. Both `.env` files stay out
of git.

Signing in locally needs a local yappio-auth that knows `http://localhost:5186/auth/callback`. Set
`VITE_AUTH_ISSUER` for the site and `AUTH_ISSUER` for the API to its address.

## Release

1. Deploy yappio-auth with avvado in its `clients.ts` and `themes/avvado`.
2. Route `avvado.yappai.de` and `avvado-api.yappai.de` (`docker/traefik.yml`).
3. `docker compose --env-file server/.env -f docker/docker-compose.yml up -d --build`
