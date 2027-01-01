#!/usr/bin/env bash
# A throwaway Ghisa with invented data: own database (port 5433), backend on 8081, no login, no Hevy key,
# no Claude (the command points to a program that does not exist: the real one is signed in on this PC and costs).
# To try the coach, GHISA_TRY_CLAUDE=<path of a fake program that answers like `claude -p --output-format json`>.
# Usage (Git Bash): backend/scripts/try.sh backend   (stays in the foreground)
#                   backend/scripts/try.sh seed      (once the backend is up)
#                   backend/scripts/try.sh down
# UI, from web/: GHISA_API_URL=http://127.0.0.1:8081 npm run dev -- --port 5174 --strictPort
set -euo pipefail
cd "$(dirname "$0")/.."
DB=ghisa-try-db

case "${1:-}" in
  backend)
    docker start "$DB" 2>/dev/null || docker run -d --name "$DB" -p 127.0.0.1:5433:5432 \
      -e POSTGRES_USER=ghisa -e POSTGRES_PASSWORD=try-only -e POSTGRES_DB=ghisa postgres:18
    until docker exec "$DB" pg_isready -h 127.0.0.1 -U ghisa >/dev/null 2>&1; do sleep 1; done
    # GHISA_ENV_FILE points nowhere, so the real .env (with the real Hevy key) is never read.
    unset GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET CLAUDE_CODE_OAUTH_TOKEN
    GHISA_ENV_FILE=target/no-env HEVY_API_KEY= GHISA_LOGIN=false GHISA_ADMIN_EMAIL= \
    GHISA_CLAUDE_COMMAND="${GHISA_TRY_CLAUDE:-no-claude-in-try}" \
    SERVER_PORT=8081 SERVER_ADDRESS=127.0.0.1 SPRING_DATASOURCE_URL=jdbc:postgresql://127.0.0.1:5433/ghisa \
    SPRING_DATASOURCE_USERNAME=ghisa SPRING_DATASOURCE_PASSWORD=try-only \
      mvn --batch-mode --no-transfer-progress spring-boot:run
    ;;
  seed) docker exec -i "$DB" psql -v ON_ERROR_STOP=1 -q -U ghisa -d ghisa < scripts/try-data.sql ;;
  down) docker rm -f -v "$DB" ;;
  *) echo "usage: $0 backend|seed|down" >&2; exit 2 ;;
esac
