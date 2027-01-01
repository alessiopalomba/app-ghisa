# CLAUDE.md - app-ghisa

Read this file first in every session. Owner: Alessio Palomba (GitHub account alessiopalomba).

## What this project is
A personal service that syncs workout data from the Hevy public API (read-only) into a local Postgres database and computes metrics: loads, volume, frequency, recovery, body measurements. Single user for now, but the design must not prevent multi-user later (see "Data rules").
The decision record is `docs/adr/0003-primo-progetto-hevy-insights.md` (the file keeps its old name: ADRs are history) (written in Italian). Treat it as the source of truth for scope, except where ADR 0016 (2026-12-23) supersedes it: the app is becoming **Ghisa**, independent of Hevy (Hevy is only an import source), with Claude Code integrated locally. The rename is done (2026-12-23).

## Language
- Code, identifiers, comments, commit messages, branch names, PR titles and PR descriptions: English.
- Everything you say to Alessio in chat: Italian, direct, no filler. Separate facts, opinions and hypotheses. Never invent data: if something is missing, ask.

## Working rules (non-negotiable)
- Never commit to `main`. The repository is public and the `protect-main` ruleset enforces it (PR only, CI jobs `build`, `docker` and `dependency-review` green, no force push; ADR 0012). Work only on branches named `claude/<issue>-<topic>` and open a pull request using the PR template.
- Alessio authorized Claude (2026-11-07) to merge its own PRs once all checks are green and read. This covers merging, not deciding: ADRs with status `Proposta` still wait for Alessio, except as below.
- Autonomous team (Alessio, 2026-12-29): the project manager (the main session) may accept ADRs that stay within `docs/visione.md`, writing "accettata dal PM" and why. Still Alessio's: spending, `v*` tags and releases, publishing, deleting data, messages to others, new permissions on his accounts (so ADR 0024 too), personal data to new services, switching Hevy off.
- Develop and test against the throwaway instance (`backend/scripts/try.sh`, invented data), never against the one in use.
- A PR is not ready unless the CI is green. Every change comes with tests.
- Never write secrets, tokens, API keys, personal data or `.env` files to the repo, logs, tests, issues or PR text: the repository, its history and its Actions logs are public. Only `.env.example` with empty placeholders.
- Non-trivial choices (new library, new dependency, data model change, anything costly to undo) are not yours to decide: write a proposal as a new ADR in `docs/adr/` with status `Proposta` (sections: Contesto, Opzioni, Decisione left empty, Conseguenze) and ask Alessio.
- Versions, APIs and prices change: verify them online before using them. Do not rely on memory.
- Do not delete files you did not create. Do not rewrite history.

## Status file (non-negotiable)
Alessio works with a project assistant on claude.ai that cannot see your chat, only what is on GitHub `main`. `docs/STATO.md` is how it knows the state of the project.
- Every PR that changes documentation (`CLAUDE.md`, `README.md`, `docs/`), adds or changes an ADR, changes dependencies, the data model, the CI, or finishes/starts a feature must also update `docs/STATO.md` in the same PR. A PR that changes only a typo or a comment does not need it.
- Keep it short and factual, in Italian (like the ADRs), with the sections already in the file. Replace stale lines instead of appending history. Date each update (YYYY-MM-DD).
- Facts only: what is merged, what was verified (and how), what was NOT verified, open PRs/issues, decisions waiting for Alessio. Mark hypotheses as such. Never include secrets.
- Do not claim "CI green" or "tested" unless you read the result of the run; write the PR/run you looked at.
- If you could not update it, say so in the PR description.

## Coding guidelines (non-negotiable)
Follow `docs/linee-guida.md` (design rules distilled from the books Alessio owns) in every change and tick its checklist before calling a PR ready. If a rule clashes with another rule or an ADR, do not pick: write an ADR with status `Proposta`. Extend the guidelines only from books you actually read, and say which.

## Stack baseline (ADR 0001 and 0002 of the workspace)
- Java 25 (OpenJDK builds only), Spring Boot 4.1, Maven (no Gradle), Postgres.
- Maven `groupId`: `io.github.alessiopalomba`. Root package: `io.github.alessiopalomba.ghisa`.
- Pin the exact Spring Boot 4.1.x and any Spring Modulith / Spring AI version only after checking the official project pages; the build must pass.
- Local ports: Spring apps use 8080-8099. Local services come from the shared compose in the `platform-infra` repo (one database and one user per project).

## Layout (same as template-app)
- `backend/`: Maven module (run `mvn` there), Dockerfile, `openapi.json`, `scripts/` (try.sh, try-data.sql, build-catalog.py).
- `web/`: the UI. `deploy/`: `compose.yaml`, `deploy.sh` (update with copy and way back, `docs/docker.md`), `test-deploy.sh`.
- The git-ignored `.env` stays at the repository root; `.env.example` too.

## Architecture
Classic Spring layers (ADR 0007), as packages under the root package (which holds only the `main` class). `controller` → `service` → `repository`, never backwards and without skipping a layer; `LayerDependencyTests` enforces it.
- `controller`: the HTTP boundary. Exposes the services (read-only REST over the metrics: handles requests, validates input, returns responses) and talks to the Hevy API through `HevyApiController`, and reads the stored Hevy JSON through `HevyStoredDataReader`, the two small entry points of `controller/hevy` (ADR 0015, addendum). Hevy's JSON is read only inside `controller/hevy` (`HevyResponseMapper`, `HevyStoredJsonMapper`), because Hevy states it may change or drop the API. The sync starts in `HevySyncController` (at startup and periodically, ADR 0008): it reads from Hevy through `HevyApiController` and hands the data to `HevySyncService`. Calls services only.
- `service`: business logic. Incremental sync (first full load, then only changes; stores the original JSON and normalised rows) and metrics computed from stored data only (metrics never call Hevy).
- `repository`: database access only (Postgres tables). No HTTP, no business logic.
- `exception`: all exceptions. `config`: Spring configuration and properties. `model`: models, with DTOs in `model/dto`. A **model** is our own data (a table row, a domain object with its rules); a **DTO** only carries data across a boundary (from Hevy, or out through REST), has no logic and ends in `Dto`. `security`: everything about security. `utils`: the `Constants` class and classes that fit nowhere else.
- `model`, `exception` and `utils` depend on no other package of the app.
**One class, one task.** A class does one job and its name says which (client, mapper, retry policy, service, repository...). If you can describe what a class does only with "and", split it. A class over about 150 lines, or with more than one reason to change, needs a reason in the PR. Helper classes of one layer live in a sub-package of that layer (e.g. `controller/hevy`), package-private, so the layer exposes a small public entry point. Java fact: a class in the parent package (e.g. `HevyApiController` in `controller`) cannot see package-private classes of the sub-package; helpers it uses are `public` and `LayerDependencyTests` allows only that entry point to use them. The layer rules and `LayerDependencyTests` apply to sub-packages too (ADR 0007, addendum).
Put new classes in the package of their type; do not create other top-level packages without an ADR. Shared library (workspace ADR 0003, `workspace-docs`): when code is generic (knows nothing of Hevy or the metrics), has its own tests and a small API, propose moving it to the shared library, even if only this app uses it; Alessio approves each move.

## Data rules
- Every table has a `user_id` column from day one.
- The Hevy API key comes from the environment variable `HEVY_API_KEY`. It is equivalent to a password: never log it, never commit it, never put it in test fixtures.
- Hevy access is read-only everywhere except the local UI write path (ADR 0015, supersedes ADR 0003 on this point): writes only when `ghisa.write.enabled=true` (off by default, only on this machine), always after a diff preview and explicit confirmation, with the previous version stored in the audit table, aborting if `updated_at` changed on Hevy, never retrying creations, never deleting. Do not call create/update endpoints from anywhere else. Real writes in tests: never; in manual checks only on a test routine Alessio created.
- Metric definitions: ADR 0014 (accepted 2026-12-23). "Recovery" is only the planned `rest_seconds` of the routine, labelled as planned.

## Checks (ADR 0032, same as template-app)
- Java is formatted by Spotless with palantir-java-format: `mvn spotless:apply`; the build (`verify`) fails on unformatted code.
- `backend/openapi.json` is the API contract. After changing the API: in `backend/`, `mvn test -Dtest=OpenApiContractTests -Dopenapi.update=true`, then `npm run api:types` in `web/`, and commit both files.
- In a response DTO a field that can be `null` is marked `@Nullable` (JSpecify): the generated web type depends on it.
- CI searches the whole history for secrets (gitleaks).

## Testing
- Contract tests for `HevyApiController` against recorded responses. No call to the real Hevy API in CI.
- Metric tests with invented data.
- Integration tests with a real Postgres via Testcontainers (ADR 0004). The shared compose from `platform-infra` is only for running the app locally, never for tests.
- Schema migrations with Flyway at the version managed by the Spring Boot BOM (ADR 0004). Never edit a migration that has already been applied: add a new one.

## Open points (do not decide alone)
- How Claude is integrated (MCP server, Anthropic API, or chat only): a later ADR.
- Frontend: a separate application calling the REST API; the backend stays a monolith, no gateway, no microservices for now (ADR 0013). Its technology and hosting are a later ADR.
- Where it runs: on this machine (Docker, ADR 0025). The cloud sync with the PC off (ADR 0010, Neon) was removed on 2026-12-30. Where a future REST API runs: a later ADR.

## Claude context (non-negotiable, asked by Alessio 2026-12-28)
The coach only knows what `ChatContextService` writes for it. Every feature or data that concerns the user's training or health must, in the same PR, reach that context (with a test) or the PR must say why not. Keep it compact: it costs tokens on every request; what must never be cut goes first. A new kind of request to Claude is a new `ClaudeTask`, with the smallest model and effort that are enough.
