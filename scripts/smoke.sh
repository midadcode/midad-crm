#!/usr/bin/env bash
# Builds the app, migrates and seeds a throwaway SQLite database, starts the
# server and walks the API with curl. Exits non-zero on the first failed check.
set -euo pipefail

cd "$(dirname "$0")/.."

export DATABASE_URL="sqlite:storage/smoke.sqlite"
export CRM_SEED_TOKEN="smoke-test-token"
export APP_KEY="${APP_KEY:-base64:F+biq1wSSNErf7/p/wx5L0ojWuGXdXoS7UOJN3tQnuo=}"
export APP_ENV=local
export SERVER_PORT="${SERVER_PORT:-8000}"
PORT="$SERVER_PORT"
BASE="http://127.0.0.1:${PORT}/api/v1"
AUTH="Authorization: Bearer ${CRM_SEED_TOKEN}"

rm -f storage/smoke.sqlite
go build -o /tmp/midad-crm .
/tmp/midad-crm migrate
/tmp/midad-crm db:seed

/tmp/midad-crm serve &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true; rm -f storage/smoke.sqlite' EXIT

for _ in $(seq 1 30); do
  curl -fs "http://127.0.0.1:${PORT}/up" >/dev/null && break
  sleep 1
done

expect() { # description, expected status, curl args...
  local what="$1" want="$2"; shift 2
  local got
  got=$(curl -s -o /tmp/smoke-body -w "%{http_code}" "$@" || true)
  if [ "$got" != "$want" ]; then
    echo "FAIL $what: wanted $want, got $got"; cat /tmp/smoke-body; echo; exit 1
  fi
  echo "ok   $what ($got)"
}

expect "health"                 200 "http://127.0.0.1:${PORT}/up"
expect "no token is rejected"   401 "$BASE/companies"
expect "me"                     200 -H "$AUTH" "$BASE/me"
expect "summary"                200 -H "$AUTH" "$BASE/summary"
expect "pipeline"               200 -H "$AUTH" "$BASE/pipeline"
expect "list companies"         200 -H "$AUTH" "$BASE/companies"
expect "create company"         201 -H "$AUTH" -H 'Content-Type: application/json' -d '{"name":"Smoke Co"}' "$BASE/companies"
expect "invalid contact"        422 -H "$AUTH" -H 'Content-Type: application/json' -d '{"first_name":"A"}' "$BASE/contacts"
expect "create deal"            201 -H "$AUTH" -H 'Content-Type: application/json' -d '{"title":"Smoke deal","amount_cents":100000}' "$BASE/deals"
expect "move deal to Won"       200 -X PUT -H "$AUTH" -H 'Content-Type: application/json' -d '{"pipeline_stage_id":5}' "$BASE/deals/3/stage"
expect "log activity"           201 -H "$AUTH" -H 'Content-Type: application/json' -d '{"kind":"note","subject":"Smoke","deal_id":3}' "$BASE/activities"
expect "list users"             200 -H "$AUTH" "$BASE/users"
expect "tasks feed"             200 -H "$AUTH" "$BASE/tasks"
expect "tasks due=overdue"      200 -H "$AUTH" "$BASE/tasks?due=overdue"
expect "filter by owner"        200 -H "$AUTH" "$BASE/companies?owner_id=1"
expect "export contacts"        200 -H "$AUTH" "$BASE/contacts/export"
expect "export companies"       200 -H "$AUTH" "$BASE/companies/export"
printf 'name,industry\nSmoke Import Co,Software\n' > /tmp/smoke-import.csv
expect "import companies"       200 -H "$AUTH" -F "file=@/tmp/smoke-import.csv" "$BASE/companies/import"
expect "list products"          200 -H "$AUTH" "$BASE/products"
expect "create product"         201 -H "$AUTH" -H 'Content-Type: application/json' -d '{"sku":"SMOKE-1","name":"Smoke Plan","price_cents":9900}' "$BASE/products"
expect "create quote"           201 -H "$AUTH" -H 'Content-Type: application/json' -d '{"company_id":1,"items":[{"description":"Line","quantity":2,"unit_price_cents":5000}]}' "$BASE/quotes"
expect "send quote"             200 -H "$AUTH" -X POST "$BASE/quotes/2/send"
expect "accept quote"           200 -H "$AUTH" -X POST "$BASE/quotes/2/accept"
expect "invoice from quote"     201 -H "$AUTH" -X POST "$BASE/quotes/2/invoice"
expect "send invoice"           200 -H "$AUTH" -X POST "$BASE/invoices/1/send"
expect "pay invoice"            200 -H "$AUTH" -X POST "$BASE/invoices/1/pay"
expect "login page"             200 "http://127.0.0.1:${PORT}/login"
expect "dashboard needs login"  302 "http://127.0.0.1:${PORT}/"
expect "app-api needs login"    401 -H 'Accept: application/json' "http://127.0.0.1:${PORT}/app-api/summary"
echo "smoke test passed"
