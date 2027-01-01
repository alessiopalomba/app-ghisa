#!/usr/bin/env bash
# Releases what is in this folder's checkout, keeping a way back. Run from Git Bash or Linux.
#   deploy.sh              build, stop, copy the data, start, check; if the check fails, go back
#   deploy.sh backup       copy the data into the backup folder
#   deploy.sh restore FILE replace the data with a copy (the current data is copied first)
#   deploy.sh rollback     swap with the version before the last one (data untouched); again to undo
# Images are tagged "good" only after a successful start, and "previous" is the good one before it.
# Settings are the .env at the root of the repository; this script only passes its path to compose.
# The database is the one of platform-infra: this script never starts or stops its container.
# Copies go to ~/ghisa-backups (BACKUP_DIR changes it), outside the checkout: git clean cannot delete them.
# One run at a time. A run restores by itself only the copy it made. A deploy that did not finish is noted in
# ~/.ghisa/deploy/ until one succeeds: later runs only tell where the copy from before it is.
set -euo pipefail
export MSYS_NO_PATHCONV=1   # Git Bash: do not rewrite the paths inside the containers
umask 077                   # the copies hold personal data, not encrypted (on Windows the home folder protects them)

CALLER="$PWD"
cd "$(dirname "$0")"
BACKUPS="${BACKUP_DIR:-$HOME/ghisa-backups}"
[[ "$BACKUPS" == /* || "$BACKUPS" == ?:* ]] || BACKUPS="$PWD/$BACKUPS"
KEEP=30
DB_CONTAINER="${GHISA_DB_CONTAINER:-platform-postgres-1}"
PROJECT="${GHISA_PROJECT:-app-ghisa}"
export GHISA_PROJECT="$PROJECT"
export GHISA_SETTINGS_FILE="${GHISA_SETTINGS_FILE:-../.env}"
SERVICES="backend web"
STATE="$HOME/.ghisa/deploy/$PROJECT"
PENDING="$STATE/pending"   # schema and copy from before a deploy that did not finish: only to warn
STOPPED=""                # set while the app is down because of this run
HINT=""                   # what to tell if the run ends while the data could not be put back

compose() { docker compose --env-file "$GHISA_SETTINGS_FILE" -f compose.yaml "$@"; }
# Queries inside the app's database run as its own user; creating and swapping databases needs the superuser.
psql_app() { docker exec "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U ghisa -d ghisa -Atc "$1"; }
psql_admin() { docker exec "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U postgres -d postgres -Atc "$1"; }
start() { compose up -d --no-build --wait --wait-timeout 300 && STOPPED=""; }
stop_app() { STOPPED=1; compose stop web backend >/dev/null; }
fail() { echo "error: $1" >&2; exit 1; }

on_exit() {
    local status=$?
    set +e
    if [[ -n "$HINT" && $status -ne 0 ]]; then
        echo "$HINT" >&2
    elif [[ -n "$STOPPED" ]]; then
        # Interrupted or failed halfway: the containers that exist are started again.
        compose start backend web >/dev/null 2>&1 || echo "the app is stopped: run deploy.sh again" >&2
    fi
    rmdir "$STATE/lock"
}

# Two runs at once could swap the databases under each other.
lock() {
    mkdir -p "$STATE"
    mkdir "$STATE/lock" 2>/dev/null || fail "another deploy.sh is running (if none is, remove $STATE/lock)"
    trap on_exit EXIT
    trap 'exit 130' INT TERM HUP
}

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
    # Reads the whole copy: listing its contents would accept a truncated one.
    docker exec -i "$DB_CONTAINER" pg_restore -f /dev/null <"$file.part" ||
        { rm -f "$file.part"; fail "copy unreadable"; }
    mv "$file.part" "$file" || fail "cannot save the copy $file"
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

# For a failure after the app was stopped. Going back from a failed deploy it stays stopped: see HINT.
restart_and_fail() {
    [[ -z "$HINT" ]] || fail "$1"
    if has good; then start_good; else compose start backend web && STOPPED=""; fi
    fail "$1"
}

# Loads the copy aside while the app runs; then stops the app, copies the current data and swaps the two
# databases in one transaction, so there is never a moment without one. The app is left stopped.
restore() {
    local safety exists
    psql_admin "DROP DATABASE IF EXISTS ghisa_incoming" >/dev/null
    psql_admin "DROP DATABASE IF EXISTS ghisa_replaced" >/dev/null
    psql_admin "CREATE DATABASE ghisa_incoming OWNER ghisa" >/dev/null
    # As platform-infra creates it: no other project's user may connect. A copy does not carry this.
    psql_admin "REVOKE CONNECT ON DATABASE ghisa_incoming FROM PUBLIC" >/dev/null
    docker exec -i "$DB_CONTAINER" pg_restore -U ghisa -d ghisa_incoming --no-owner --exit-on-error <"$1" ||
        { psql_admin "DROP DATABASE ghisa_incoming" >/dev/null; fail "restore failed: the data was not touched"; }
    stop_app
    exists="$(psql_admin "SELECT 1 FROM pg_database WHERE datname = 'ghisa'")" ||
        restart_and_fail "cannot read the database: nothing was changed"
    # Lost database: there is nothing to copy or to put aside.
    if [[ -z "$exists" ]]; then
        psql_admin "ALTER DATABASE ghisa_incoming RENAME TO ghisa" >/dev/null || fail "cannot rename ghisa_incoming"
        return
    fi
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
    local before after copy="" old_before="" old_copy=""
    if [[ -f "$PENDING" ]]; then
        { read -r old_before && read -r old_copy; } <"$PENDING" || fail "unreadable $PENDING"
        echo "warning: an earlier deploy did not finish; the data from before it is in $old_copy" >&2
        echo "warning: nothing restores it by itself; by hand: deploy/deploy.sh restore $old_copy" >&2
    fi
    before="$(schema)"
    if ! compose build; then
        # Half a build may have replaced one image.
        if has good; then tag good latest; fi
        fail "build failed: what was running is still running"
    fi
    # No writes between the copy and the new version, or going back would lose them.
    stop_app
    if [[ "$before" != none ]]; then
        copy="$(backup)" || { has good && start_good; fail "no copy, no deploy"; }
        echo "data copied to $copy"
        [[ -n "$old_copy" ]] || printf '%s\n' "$before" "$copy" >"$PENDING"
    fi
    if start; then
        rm -f "$PENDING"
        promote
        rotate
        echo "deployed: http://127.0.0.1:${GHISA_WEB_PORT:-5173}"
        return
    fi

    compose logs --tail 40 backend web >&2
    stop_app
    has good || { STOPPED=""; fail "the new version does not start and there is no previous one${copy:+; data copy in $copy}"; }
    echo "the new version does not start: going back" >&2
    # A migration of the new version would stay: put the data back as it was.
    after="$(schema)" || after=unknown
    if [[ -n "$copy" && "$after" != "$before" ]]; then
        echo "the database changed: restoring $copy" >&2
        HINT="the app is stopped and the data was NOT put back (still migrated): run deploy/deploy.sh restore $copy"
        restore "$copy"
        HINT=""
    fi
    start_good || fail "the previous version does not start either: data copy in $copy"
    if [[ -z "$old_copy" ]]; then
        rm -f "$PENDING"
    elif [[ "$before" != "$old_before" ]]; then
        fail "deploy failed: the previous image is running on a database an unfinished deploy migrated, not its own schema; to match them: deploy/deploy.sh restore $old_copy"
    fi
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
    deploy)
        lock
        deploy
        ;;
    backup)
        lock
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
        lock
        database
        restore "$file"
        # Not "latest": it may be a build that was never proven.
        if has good; then start_good; else start; fi
        rm -f "$PENDING"
        echo "restored $2"
        ;;
    rollback)
        lock
        rollback
        ;;
    *) fail "usage: deploy.sh [backup | restore FILE | rollback]" ;;
esac
