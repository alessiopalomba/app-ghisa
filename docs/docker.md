# Ghisa su Docker (ADR 0025)

Servono Docker e i repository `app-ghisa` e `platform-infra` (in `..\..\platform\`).

## La prima volta

1. Database: `docker compose -f ../../platform/platform-infra/compose.yaml up -d`
2. Claude: nel terminale `claude setup-token`, accedi dal browser, copia il token e incollalo in `.env` come `CLAUDE_CODE_OAUTH_TOKEN=...`. Non incollarlo in chat.
3. `.env` come da `.env.example` (le `SPRING_DATASOURCE_*` le imposta il compose).
4. In `.env` imposta `GHISA_ADMIN_EMAIL` **prima del primo accesso**: senza, il primo che entra è un utente ordinario e non vede i dati già presenti. La registrazione è aperta di base (`GHISA_SIGNUP_OPEN=false` la chiude).
5. `docker compose up -d --build`, poi apri `http://127.0.0.1:5173`.

## Dopo

- Ripartono da soli con Docker (`restart: unless-stopped`); accendi l'avvio automatico di Docker Desktop.
- Aggiornare: copia del database, poi `docker tag app-ghisa app-ghisa:precedente` e `docker tag app-ghisa-ui app-ghisa-ui:precedente`, `git pull`, `docker compose up -d --build`.
- Tornare indietro: rietichetta le due immagini `precedente` come `latest`, poi `docker compose up -d --no-build`. Se nel frattempo è passata una migrazione, ripristina anche la copia; dopo la V19 e la V20 (solo tabelle nuove) invece non serve alcun ripristino. Dopo la V21 e la V22 serve la copia solo per tornare a prima della V21 dopo aver importato le schede (piano e programma puntano alle schede di Ghisa); tornando a prima della V22 basta rietichettare, ma risalvare una scheda ne perde gli intervalli di ripetizioni (non provato).
- Fermare: `docker compose stop` (il database si ferma a parte).
- Log: `docker compose logs -f backend`.
- Sviluppo con Vite: prima `docker compose stop web`, la porta 5173 è la stessa.

## Dal telefono

`tailscale serve --bg 5173` (solo la tua rete privata; per toglierlo `tailscale serve reset`). In `.env` servono `GHISA_ALLOWED_HOSTS` e `GHISA_PUBLIC_URL` col nome `.ts.net` (vedi `docs/accesso-dal-cellulare.md`). Mai porte aperte sul router, mai Funnel.
