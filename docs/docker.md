# Ghisa su Docker (ADR 0025)

Servono Docker e i repository `app-ghisa` e `platform-infra` (in `..\..\platform\`).

## La prima volta

1. Database: `docker compose -f ../../platform/platform-infra/compose.yaml up -d`
2. Claude: nel terminale `claude setup-token`, accedi dal browser, copia il token e incollalo in `.env` come `CLAUDE_CODE_OAUTH_TOKEN=...`. Non incollarlo in chat.
3. `.env` nella radice del repository, come da `.env.example` (le `SPRING_DATASOURCE_*` le imposta il compose).
4. In `.env` imposta `GHISA_ADMIN_EMAIL` **prima del primo accesso**: senza, il primo che entra è un utente ordinario e non vede i dati già presenti. La registrazione è aperta di base (`GHISA_SIGNUP_OPEN=false` la chiude).
5. In Git Bash: `deploy/deploy.sh`, poi apri `http://127.0.0.1:5173`.

## Dopo

- Ripartono da soli con Docker (`restart: unless-stopped`); accendi l'avvio automatico di Docker Desktop.
- Aggiornare: `git pull`, poi `deploy/deploy.sh`. Costruisce le immagini, ferma l'app, copia il database `ghisa` in `~/ghisa-backups` (sotto la tua cartella utente, fuori dal repository, non cifrata, ultime 30; `BACKUP_DIR` la cambia), avvia e controlla che risponda. Se la nuova versione non parte, rimette le immagini di prima e, se è passata una migrazione, anche i dati. Il container del database non viene mai fermato né avviato.
- Tornare indietro: `deploy/deploy.sh rollback` scambia con la versione precedente (i dati restano; rilancialo per annullare). Se nel frattempo è passata una migrazione può servire anche `deploy/deploy.sh restore FILE`, che copia prima i dati attuali; dopo la V19 e la V20 (solo tabelle nuove) non serve alcun ripristino. Dopo la V21 e la V22 serve la copia solo per tornare a prima della V21 dopo aver importato le schede (piano e programma puntano alle schede di Ghisa); tornando a prima della V22 bastano le immagini, ma risalvare una scheda ne perde gli intervalli di ripetizioni (non provato).
- Copia a mano: `deploy/deploy.sh backup`.
- Un comando alla volta: se dice che un altro è in corso e non è vero (terminale chiuso di colpo, PC spento), cancella la cartella `lock` che indica. Lo script ripristina da solo soltanto la copia che ha appena fatto. Di un aggiornamento non finito resta un avviso (fino al primo riuscito) con la copia di prima e il comando `restore` da lanciare a mano: ripristinarla cancella ciò che è stato scritto dopo.
- La prova di `deploy.sh`, su una copia usa e getta con dati inventati: `deploy/test-deploy.sh`.
- Fermare: `docker compose --env-file .env -f deploy/compose.yaml stop` dalla radice (il database si ferma a parte).
- Log: `docker compose --env-file .env -f deploy/compose.yaml logs -f backend`.
- Sviluppo con Vite: prima `docker compose --env-file .env -f deploy/compose.yaml stop web`, la porta 5173 è la stessa.

## Dal telefono

`tailscale serve --bg 5173` (solo la tua rete privata; per toglierlo `tailscale serve reset`). In `.env` servono `GHISA_ALLOWED_HOSTS` e `GHISA_PUBLIC_URL` col nome `.ts.net` (vedi `docs/accesso-dal-cellulare.md`). Mai porte aperte sul router, mai Funnel.
