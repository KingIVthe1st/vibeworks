# Audit intake

Run these commands from this directory with Wrangler 4 installed.

```sh
wrangler d1 execute DB --local --file=schema.sql
wrangler dev --local --port 8797 --no-infer-origin-from-routes
```

Run `npm run dev` from the repo root in a second terminal and open
`/audit/` on localhost or 127.0.0.1. Vite dev posts to the local Worker.
Production builds use the same origin at `/api/audit`. To test a built
preview locally, build with
`VITE_AUDIT_ENDPOINT=http://127.0.0.1:8797/api/audit npm run build`.
Only use trusted endpoints since the form sends contact details.

Inspect local submissions with the following query. For production, use
`--remote` in place of `--local` with authorized Cloudflare access.
Keep the results private. There is no HTTP read endpoint or notification service.

```sh
wrangler d1 execute DB --local --command "SELECT * FROM audit_submissions ORDER BY created_at DESC LIMIT 10"
```

## First release after approval

Run from the repository root on the reviewed feature commit with a clean
index, authenticated Wrangler and GitHub CLI. The domain and www must be
proxied by Cloudflare. The Pages workflow publishes the form on merge.
Deploy the Worker first. Stop on any failure. If the database already exists,
skip creation and verify its ID before continuing.

```sh
set -eu
test "$(git branch --show-current)" = feat/audit-front-door
git diff --cached --quiet
export CLOUDFLARE_ACCOUNT_ID=1ce7c9cf3cebf8754e21c13cbd317b57
cd workers/audit-intake
wrangler d1 create vibeworks-audit --no-update-config
wrangler d1 list --json | node -e '
const fs = require("node:fs")
const rows = JSON.parse(fs.readFileSync(0, "utf8")).filter(r => r.name === "vibeworks-audit")
if (rows.length !== 1 || !/^[a-f0-9-]{36}$/i.test(rows[0].uuid)) throw Error("Check D1 ID")
const file = "wrangler.toml"
const config = fs.readFileSync(file, "utf8")
const next = config.replace("00000000-0000-0000-0000-000000000000", rows[0].uuid)
if (next === config) throw Error("Check existing binding")
fs.writeFileSync(file, next)
'
wrangler d1 execute DB --remote --file=schema.sql --yes
wrangler deploy
git add wrangler.toml
git commit -m "Bind audit Worker to production D1"
cd ../..
git push -u origin feat/audit-front-door
gh pr create --base main --head feat/audit-front-door --fill
gh pr merge feat/audit-front-door --squash --auto
```

If GitHub auto-merge is disabled, wait for required checks and reviews,
then run `gh pr merge feat/audit-front-door --squash`.
