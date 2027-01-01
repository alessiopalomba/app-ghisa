#!/usr/bin/env bash
# Releases what is in this folder's checkout, keeping a way back. Run from Git Bash or Linux.
#   deploy.sh              build, stop, copy the data, start, check; if the check fails, go back
#   deploy.sh backup       copy the data into deploy/backups/
#   deploy.sh restore FILE replace the data with a copy (the current data is copied first)
#   deploy.sh rollback     swap with the version before the last one (data untouched); again to undo
# Images are tagged "good" only after a successful start, and "previous" is the good one before it.
# Settings are the .env at the root of the repository; this script only passes its path to compose.
# The database is the one of platform-infra: this script never starts or stops its container.
set -euo pipefail
export MSYS_NO_PATHCONV=1   # Git Bash: do not rewrite the paths inside the containers
umask 077                   # the copies hold personal data, not encrypted

CALLER="$PWD"
cd "$(dirname "$0")"
BACKUPS="${BACKUP_DIR:-backups}"
KEEP=30
DB_CONTAINER="${GHISA_DB_CONTAINER:-platform-postgres-1}"
PROJECT="${GHISA_PROJECT:-app-ghisa}"
export GHISA_PROJECT="$PROJECT"
export GHISA_SETTINGS_FILE="${GHISA_SETTINGS_FILE:-../.env}"
SERVICES="backend web"

compose() { docker compose --env-file "$GHISA_SETTINGS_FILE" -f compose.yaml "$@"; }
# Queries inside the app's database run as its own user; creating and swapping databases needs the superuser.
psql_app() { docker exec "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U ghisa -d ghisa -Atc "$1"; }
psql_admin() { docker exec "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U postgres -d postgres -Atc "$1"; }
start() { compose up -d --no-build --wait --wait-timeout 300; }
stop_app() { compose stop web backend >/dev/null; }
fail() { echo "error: $1" >&2; exit 1; }

database() {
    docker exec "$DB_CONTAINER" pg_isready -q -h 127.0.0.1 -U postgres ||
        fail "the database is not running: start platform-infra first"
}

# The last migration applied; "none" on an empty database.
schema() {
    local has
    # Inside $(...) set -e does not apply: a failed query must not read as "none".
    has="$(psql_app "SELECT to_regclass('flyway_schema_history') IS NOT NULL")" || fail "cannot read the database"
    [[ "$has" == t ]] || { echo none; return; }
    psql_app "SELECT coalesce(max(installed_rank), 0) FROM flyway_schema_history WHERE success" ||
        fail "cannot read the database"
}

# Writes a copy, checks it can be read back, and prints its path. Call it as file="$(backup)", never inside
# another command: only an assignment stops the script when it fails.
backup() {
    mkdir -p "$BACKUPS" || fail "cannot create $BACKUPS"
    local file
    file="$BACKUPS/$(date +%Y%m%d-%H%M%S)-$$-$RANDOM.dump"
    docker exec "$DB_CONTAINER" pg_dump -U postgres -d ghisa -Fc >"$file.part" ||
        { rm -f "$file.part"; fail "copy failed"; }
    docker exec -i "$DB_CONTAINER" pg_restore --list <"$file.part" >/dev/null ||
        { rm -f "$file.part"; fail "copy unreadable"; }
    mv "$file.part" "$file"
    echo "$file"
}

# Only after a success, so that a copy about to be used is never deleted.
rotate() { { ls -1t "$BACKUPS"/*.dump 2>/dev/null || true; } | tail -n +$((KEEP + 1)) | xargs -r -d '\n' rm -f; }

# The image names compose builds: <project> and <project>-ui.
image() { if [[ "$1" == web ]]; then echo "$PROJECT-ui"; else echo "$PROJECT"; fi; }

has() {
    local service
    for service in $SERVICES; do docker image inspect "$(image "$service"):$1" >/dev/null 2>&1 || return 1; done
}

tag() {
    local service
    for service in $SERVICES; do docker tag "$(image "$service"):$1" "$(image "$service"):$2"; done
}

# Same content, even if a rebuild gave it another id.
same() {
    local service name
    for service in $SERVICES; do
        name="$(image "$service")"
        [[ "$(docker image inspect -f '{{json .RootFS.Layers}}{{json .Config}}' "$name:$1")" == \
        "$(docker image inspect -f '{{json .RootFS.Layers}}{{json .Config}}' "$name:$2")" ]] || return 1
    done
}

# An app started without this script has no "good" image yet: what is running becomes the way back.
adopt_running() {
    has good && return
    local service id
    for service in $SERVICES; do
        id="$(compose ps -q --status running "$service")"
        [[ -n "$id" ]] || return 0
        docker tag "$(docker inspect -f '{{.Image}}' "$id")" "$(image "$service"):good"
    done
}

# What just started becomes "good"; a redeploy without changes keeps "previous" as it is.
promote() {
    if has good && ! same latest good; then tag good previous; fi
    tag latest good
}

start_good() {
    tag good latest
    start
}

# For a failure after the app was stopped.
restart_and_fail() {
    if has good; then start_good; else compose start backend web; fi
    fail "$1"
}

# Loads the copy aside while the app runs; then stops the app, copies the current data and swaps the two
# databases in one transaction, so there is never a moment without one. The app is left stopped.
restore() {
    local safety
    psql_admin "DROP DATABASE IF EXISTS ghisa_incoming" >/dev/null
    psql_admin "DROP DATABASE IF EXISTS ghisa_replaced" >/dev/null
    psql_admin "CREATE DATABASE ghisa_incoming OWNER ghisa" >/dev/null
    # As platform-infra creates it: no other project's user may connect. A copy does not carry this.
    psql_admin "REVOKE CONNECT ON DATABASE ghisa_incoming FROM PUBLIC" >/dev/null
    docker exec -i "$DB_CONTAINER" pg_restore -U ghisa -d ghisa_incoming --no-owner --exit-on-error <"$1" ||
        { psql_admin "DROP DATABASE ghisa_incoming" >/dev/null; fail "restore failed: the data was not touched"; }
    stop_app
    safety="$(backup)" || restart_and_fail "no copy of the current data: nothing was changed"
    echo "current data copied to $safety"
    psql_admin "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'ghisa'" >/dev/null
    psql_admin "ALTER DATABASE ghisa RENAME TO ghisa_replaced; ALTER DATABASE ghisa_incoming RENAME TO ghisa" >/dev/null ||
        restart_and_fail "the databases were not swapped: nothing was changed"
    psql_admin "DROP DATABASE ghisa_replaced" >/dev/null
}

deploy() {
    database
    adopt_running
    local before after copy=""
    before="$(schema)"
    compose build || fail "build failed: what was running is still running"
    # No writes between the copy and the new version, or going back would lose them.
    stop_app
    if [[ "$before" != none ]]; then
        copy="$(backup)" || { has good && start_good; fail "no copy, no deploy"; }
        echo "data copied to $copy"
    fi
    if start; then
        promote
        rotate
        echo "deployed: http://127.0.0.1:${GHISA_WEB_PORT:-5173}"
        return
    fi

    compose logs --tail 40 backend web >&2
    stop_app
    has good || fail "the new version does not start and there is no previous one"
    echo "the new version does not start: going back" >&2
    # A migration of the new version would stay: put the data back as it was.
    after="$(schema)" || after=unknown
    if [[ -n "$copy" && "$after" != "$before" ]]; then
        echo "the database changed: restoring $copy" >&2
        restore "$copy"
    fi
    start_good || fail "the previous version does not start either: data copy in $copy"
    fail "deploy failed: the previous version is running again"
}

# Exchanges "good" and "previous".
swap() {
    local service name
    for service in $SERVICES; do
        name="$(image "$service")"
        docker tag "$name:previous" "$name:swap"
        docker tag "$name:good" "$name:previous"
        docker tag "$name:swap" "$name:good"
        docker image rm "$name:swap" >/dev/null
    done
}

rollback() {
    database
    has good && has previous || fail "no previous version"
    swap
    start_good && return
    stop_app
    swap
    start_good
    fail "the previous version does not start with the current data: back to the one before rollback"
}

# Compose resolves the path from this folder, like this test does.
[[ -f "$GHISA_SETTINGS_FILE" ]] || fail "no .env at the root of the repository (see .env.example)"

case "${1:-deploy}" in
    deploy) deploy ;;
    backup)
        database
        file="$(backup)"
        rotate
        echo "$file"
        ;;
    restore)
        [[ $# -eq 2 ]] || fail "usage: deploy.sh restore FILE"
        # The path as typed where the command was run, else relative to deploy/.
        file="$2"
        [[ "$file" == /* || "$file" == ?:* || ! -f "$CALLER/$file" ]] || file="$CALLER/$file"
        [[ -f "$file" ]] || fail "no such file: $2"
        database
        restore "$file"
        start
        echo "restored $2"
        ;;
    rollback) rollback ;;
    *) fail "usage: deploy.sh [backup | restore FILE | rollback]" ;;
esac
