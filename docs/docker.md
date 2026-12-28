# Ghisa su Docker (ADR 0025)

Servono Docker e i repository `app-ghisa`, `app-ghisa-ui` (accanto) e `platform-infra` (in `..\..\platform\`).

## La prima volta

1. Database: `docker compose -f ../../platform/platform-infra/compose.yaml up -d`
2. Claude: nel terminale `claude setup-token`, accedi dal browser, copia il token e incollalo in `.env` come `CLAUDE_CODE_OAUTH_TOKEN=...`. Non incollarlo in chat.
3. `.env` come da `.env.example` (le `SPRING_DATASOURCE_*` le imposta il compose).
4. `docker compose up -d --build`, poi apri `http://127.0.0.1:5173`.

## Dopo

- Ripartono da soli con Docker (`restart: unless-stopped`); accendi l'avvio automatico di Docker Desktop.
- Aggiornare: `git pull` nei due repository, poi `docker compose up -d --build`.
- Fermare: `docker compose stop` (il database si ferma a parte).
- Log: `docker compose logs -f backend`.
- Sviluppo con Vite: prima `docker compose stop web`, la porta 5173 è la stessa.

## Dal telefono

`tailscale serve --bg 5173` (solo la tua rete privata; per toglierlo `tailscale serve reset`). In `.env` servono `GHISA_ALLOWED_HOSTS` e `GHISA_PUBLIC_URL` col nome `.ts.net` (vedi `docs/accesso-dal-cellulare.md`). Mai porte aperte sul router, mai Funnel.
