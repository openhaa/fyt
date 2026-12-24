#!/usr/bin/env bash
# Cria um Postgres temporário, aplica as migrações e testa as regras de acesso.
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
DIR="$(mktemp -d)"; PORT="${PGTESTPORT:-54329}"
AS=(); if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; AS=(runuser -u postgres --); fi
trap '"${AS[@]}" "$BIN/pg_ctl" -D "$DIR/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
"${AS[@]}" "$BIN/initdb" -D "$DIR/db" -U postgres -A trust >/dev/null
"${AS[@]}" "$BIN/pg_ctl" -D "$DIR/db" -o "-p $PORT -k $DIR -c listen_addresses=" -w start >/dev/null
run() { "$BIN/psql" -h "$DIR" -p "$PORT" -U postgres -q -v ON_ERROR_STOP=1 "$@"; }
run -f supabase/tests/stub_auth.sql
for f in supabase/migrations/*.sql; do run -f "$f"; done
run -o /dev/null -f supabase/tests/rls.sql
echo "Regras de acesso: tudo certo."
