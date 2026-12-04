#!/usr/bin/env bash
# 빈 PostgreSQL 데이터베이스에 스키마를 적용하고 RLS 검사를 돌린다.
# 사용: DATABASE_URL=postgres://postgres@localhost:5432/postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
run() { psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$1"; }
run tests/shim.sql
for f in migrations/*.sql; do run "$f"; done
run tests/rls_test.sql
