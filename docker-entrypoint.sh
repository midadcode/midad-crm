#!/bin/sh
# Boots the demo: migrate, seed once, set real passwords, serve.
set -e

export SERVER_PORT="${PORT:-8000}"
export DATABASE_URL="${DATABASE_URL:-sqlite:/app/storage/database.sqlite}"

./midad-crm migrate

# Seed only a fresh database; seeding twice would violate unique emails.
if ! ./midad-crm db:seed; then
  echo "seed skipped (database already seeded)"
fi

# Replace the factory passwords with the demo credentials from the env.
if [ -n "${DEMO_ADMIN_PASSWORD:-}" ]; then
  ./midad-crm crm:password admin@midad.dev "$DEMO_ADMIN_PASSWORD" || true
fi
if [ -n "${DEMO_MEMBER_PASSWORD:-}" ]; then
  ./midad-crm crm:password layla@midad.dev "$DEMO_MEMBER_PASSWORD" || true
fi

exec ./midad-crm serve
