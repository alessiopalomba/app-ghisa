#!/usr/bin/env bash
# Proves deploy.sh on a separate copy of Ghisa: own project name, database container, network, ports, settings file
# and backup folder, invented data. The real .env and database are never touched. Needs Docker.
# It changes backend/ and web/index.html for the trial and puts them back at the end.
set -euo pipefail
export MSYS_NO_PATHCONV=1

cd "$(dirname "$0")"
export GHISA_PROJECT="ghisa-deploy-test-$$"
export GHISA_DB_CONTAINER="$GHISA_PROJECT-db" GHISA_DB_NETWORK="$GHISA_PROJECT-net"
export GHISA_WEB_PORT="${TEST_WEB_PORT:-8098}" GHISA_BACKEND_PORT="${TEST_BACKEND_PORT:-8097}"
export BACKUP_DIR="backups/test-$$"
export GHISA_SETTINGS_FILE="$BACKUP_DIR/settings.env"
# The shell would win over the settings file.
unset GHISA_DB_PASSWORD
MIGRATIONS=../backend/src/main/resources/db/migration
URL="http://127.0.0.1:$GHISA_WEB_PORT"
STATE="$HOME/.ghisa/deploy/$GHISA_PROJECT"
cp ../web/index.html ../web/index.html.original

compose() { docker compose --env-file "$GHISA_SETTINGS_FILE" -f compose.yaml "$@"; }

cleanup() {
    mv -f ../web/index.html.original ../web/index.html
    rm -f "$MIGRATIONS"/V900?__test_*.sql
    compose down >/dev/null 2>&1 || true
    docker rm -f -v "$GHISA_DB_CONTAINER" >/dev/null 2>&1 || true
    docker network rm "$GHISA_DB_NETWORK" >/dev/null 2>&1 || true
    docker image rm "$GHISA_PROJECT"{,-ui}:{latest,good,previous} >/dev/null 2>&1 || true
    rm -rf "$BACKUP_DIR" "$STATE"
    rmdir "$HOME/.ghisa/deploy" 2>/dev/null || true
    rmdir backups 2>/dev/null || true
}
trap cleanup EXIT

fail() { echo "FAIL: $1" >&2; exit 1; }
sql() { docker exec "$GHISA_DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U "${2:-ghisa}" -d "${3:-ghisa}" -Atc "$1"; }
add() { sql "INSERT INTO trial VALUES ('$1')" >/dev/null; }
has_row() { [[ "$(sql "SELECT count(*) FROM trial WHERE word = '$1'")" == 1 ]]; }
answers() { curl -sf "$URL/" >/dev/null && [[ "$(curl -s -o /dev/null -w '%{http_code}' "$URL/api")" != 5* ]]; }
title() { curl -sf "$URL/" | grep -o '<title>.*</title>'; }
retitle() { sed -i "s|<title>.*</title>|<title>$1</title>|" ../web/index.html; }
break_backend() {
    echo "CREATE TABLE trial_migrated (x int);" >"$MIGRATIONS"/V9001__test_ok.sql
    echo "this is not sql;" >"$MIGRATIONS"/V9002__test_broken.sql
}
mend_backend() { rm -f "$MIGRATIONS"/V900?__test_*.sql; }
migrated() { [[ -n "$(sql "SELECT to_regclass('$1')")" ]]; }
running() { [[ "$(compose ps -q --status running | wc -l)" -eq "$1" ]]; }

mkdir -p "$BACKUP_DIR"
printf '%s\n' GHISA_DB_PASSWORD=test-only HEVY_API_KEY= GOOGLE_CLIENT_ID=test GOOGLE_CLIENT_SECRET=test \
    >"$GHISA_SETTINGS_FILE"

# A database of its own, created the way platform-infra does it.
docker network create "$GHISA_DB_NETWORK" >/dev/null
docker run -d --name "$GHISA_DB_CONTAINER" --network "$GHISA_DB_NETWORK" --network-alias postgres \
    -e POSTGRES_PASSWORD=test-only postgres:18.7 >/dev/null
until docker exec "$GHISA_DB_CONTAINER" pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done
sql "CREATE ROLE ghisa LOGIN PASSWORD 'test-only'" postgres postgres >/dev/null
sql "CREATE ROLE outsider LOGIN" postgres postgres >/dev/null
sql "CREATE DATABASE ghisa OWNER ghisa" postgres postgres >/dev/null
sql "REVOKE CONNECT ON DATABASE ghisa FROM PUBLIC" postgres postgres >/dev/null

echo "== a copy started without this script, then a version that does not start"
compose up -d --build --wait --wait-timeout 300
answers || fail "not answering after the first start"
sql "CREATE TABLE trial (word text)" >/dev/null
add kept
break_backend
bash deploy.sh && fail "a broken version was reported as deployed"
answers || fail "not answering after going back to what was running"
has_row kept || fail "data lost going back"
[[ -z "$(sql "SELECT to_regclass('trial_migrated')")" ]] || fail "the database was not put back"
mend_backend
bash deploy.sh

echo "== copy and restore, with the path typed from the project folder"
copy="$(bash deploy.sh backup | tail -1)"
add later
(cd .. && bash deploy/deploy.sh restore "${copy#"$PWD"/}")
has_row kept || fail "restore lost the data"
has_row later && fail "restore kept what was written after the copy"
[[ "$(sql "SELECT has_database_privilege('outsider', 'ghisa', 'CONNECT')")" == f ]] ||
    fail "the restored database is open to other users"
answers || fail "not answering after a restore"

echo "== a copy that cannot be read"
add safe
echo garbage >"$BACKUP_DIR/garbage.dump"
bash deploy.sh restore "$BACKUP_DIR/garbage.dump" && fail "accepted a broken copy"
has_row safe && answers || fail "a refused copy changed something"
rm "$BACKUP_DIR/garbage.dump"

head -c "$(($(wc -c <"$copy") / 2))" "$copy" >"$BACKUP_DIR/truncated.dump"
bash deploy.sh restore "$BACKUP_DIR/truncated.dump" && fail "accepted a truncated copy"
has_row safe && answers || fail "a truncated copy changed something"
rm "$BACKUP_DIR/truncated.dump"

echo "== a second run while one is working"
copy="$(bash deploy.sh backup | tail -1)"
bash deploy.sh restore "$copy" &
first=$!
until [[ -d "$STATE/lock" ]]; do sleep 0.2; done
bash deploy.sh restore "$copy" 2>"$BACKUP_DIR/second.log" && fail "two restores ran together"
grep -q "another deploy.sh is running" "$BACKUP_DIR/second.log" || fail "the second run was refused for another reason"
wait "$first" || fail "the first restore failed"
has_row safe && answers || fail "data lost with two runs"

echo "== restore after the database is gone"
compose stop web backend
sql "DROP DATABASE ghisa" postgres postgres >/dev/null
bash deploy.sh restore "$copy"
has_row safe && answers || fail "a lost database was not restored"
[[ "$(sql "SELECT has_database_privilege('outsider', 'ghisa', 'CONNECT')")" == f ]] ||
    fail "the recreated database is open to other users"

echo "== restore after a half build: the unproven image must not start"
echo "CREATE TABLE trial_unproven (x int);" >"$MIGRATIONS"/V9001__test_unproven.sql
compose build backend
mend_backend
bash deploy.sh restore "$copy"
migrated trial_unproven && fail "restore started an image that was never proven"
answers || fail "not answering"

echo "== deploy with the app stopped, a new version, the same again, rollback and back"
compose stop web backend
bash deploy.sh
retitle second
bash deploy.sh
bash deploy.sh
[[ "$(title)" == "<title>second</title>" ]] || fail "the new version is not running"
bash deploy.sh rollback
[[ "$(title)" != "<title>second</title>" ]] || fail "rollback kept the new version"
bash deploy.sh rollback
[[ "$(title)" == "<title>second</title>" ]] || fail "a second rollback did not undo the first"

echo "== a deploy interrupted after its migration, the version is used, then a broken one with a migration"
# From here the applied migrations keep their files: Flyway refuses a database with a migration missing in between.
echo "CREATE TABLE trial_migrated (x int);" >"$MIGRATIONS"/V9001__test_ok.sql
echo "SELECT pg_sleep(25);" >"$MIGRATIONS"/V9002__test_slow.sql
bash deploy.sh &
first=$!
until migrated trial_migrated; do
    kill -0 "$first" 2>/dev/null || fail "the deploy ended before its migration"
    sleep 1
done
kill -TERM "$first"
wait "$first" && fail "the interrupted deploy reported success"
[[ -f "$STATE/pending" && ! -d "$STATE/lock" ]] || fail "the interrupted deploy left no trace, or its lock"
running 2 || fail "the interrupted deploy left the app stopped"
trace="$(cat "$STATE/pending")"
add used
echo "CREATE TABLE trial_second (x int);" >"$MIGRATIONS"/V9003__test_ok.sql
echo "this is not sql;" >"$MIGRATIONS"/V9004__test_broken.sql
bash deploy.sh 2>"$BACKUP_DIR/failed.log" && fail "a broken version was reported as deployed"
has_row used || fail "what was written after the interrupted deploy was lost"
migrated trial_second && fail "the migration of this run was not undone"
migrated trial_migrated || fail "the copy of an earlier run was restored by itself"
answers || fail "not answering after going back"
grep -q "deploy.sh restore" "$BACKUP_DIR/failed.log" && grep -q "not its own schema" "$BACKUP_DIR/failed.log" ||
    fail "no warning about the unfinished deploy"
grep -q "previous version is running again" "$BACKUP_DIR/failed.log" && fail "claimed that all is as before"
[[ "$(cat "$STATE/pending")" == "$trace" ]] || fail "the trace of the unfinished deploy changed"
rm "$MIGRATIONS"/V9003__test_ok.sql "$MIGRATIONS"/V9004__test_broken.sql

echo "== the copy of this run cannot be restored"
# An extension only the superuser can create: the restore, done as the app's user, fails.
sql "CREATE EXTENSION file_fdw" postgres >/dev/null
echo "CREATE TABLE trial_third (x int);" >"$MIGRATIONS"/V9005__test_ok.sql
echo "this is not sql;" >"$MIGRATIONS"/V9006__test_broken.sql
bash deploy.sh 2>"$BACKUP_DIR/failed.log" && fail "a broken version was reported as deployed"
grep -q "data was NOT put back" "$BACKUP_DIR/failed.log" || fail "no word on how to recover"
running 0 || fail "the app runs on data that was not put back"
has_row used || fail "data lost"
rm "$MIGRATIONS"/V9006__test_broken.sql
sql "DROP EXTENSION file_fdw" postgres >/dev/null

echo "== a version that takes more than a minute to start"
echo "SELECT pg_sleep(80);" >"$MIGRATIONS"/V9007__test_slow.sql
bash deploy.sh || fail "a good but slow version was refused"
answers || fail "not answering after a slow start"
[[ ! -f "$STATE/pending" ]] || fail "a successful deploy kept the trace"

echo OK
