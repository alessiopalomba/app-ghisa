# Sviluppo: dettagli tecnici

Stato del progetto: [STATO.md](STATO.md). Regole di lavoro per Claude Code: [CLAUDE.md](../CLAUDE.md). Decisioni: [adr/](adr). La numerazione degli ADR parte da 0003 perché 0001 e 0002 sono ADR del workspace.

## Prerequisiti
- JDK 25 (build OpenJDK). Se `JAVA_HOME` punta a un JDK più vecchio, Maven fallisce con `release version 25 not supported`.
- Maven 3.9 (il wrapper `mvnw` non c'è ancora).
- Docker Desktop acceso: serve ai test (Testcontainers) e al Postgres locale.
- Per la sync: una chiave API Hevy (solo utenti Hevy Pro, da https://hevy.com/settings?developer).

## Configurazione
Copia `.env.example` in `.env` nella cartella del progetto (ignorato da Git) e riempi i valori dal gestore di password. L'app legge `.env` all'avvio se lo trova nella cartella da cui parte (`spring.config.import` in `application.yaml`); le variabili d'ambiente vere hanno la precedenza, quindi in un ambiente di esecuzione basta impostarle lì. I test non leggono mai `.env`.

| Variabile | Uso |
|---|---|
| `HEVY_API_KEY` | Chiave API Hevy. È una password: mai nei log, nei test o in Git. |
| `GHISA_USER_ID` | Facoltativa: UUID dell'unico utente (default in `application.yaml`). |
| `GHISA_DB_PASSWORD` | Password dell'utente `ghisa` del Postgres di `platform-infra`. |

L'app parte anche senza `HEVY_API_KEY`: la chiave viene controllata solo quando si chiama Hevy.

## Comandi
- Build e test: `mvn verify` (avvia Postgres 18.6 con Testcontainers; nessuna chiamata alla vera API Hevy).
- Avvio locale: prima `docker compose up -d --wait` in `platform-infra`, poi `mvn spring-boot:run` dalla cartella del progetto (serve per trovare `.env`). Porta 8080, health su `/actuator/health`. Con `HEVY_API_KEY` impostata, la sync con Hevy parte 30 secondi dopo l'avvio.

## Esecuzione a PC spento (ADR 0010)
La sync gira ogni 6 ore (minuto 17, UTC) sul workflow GitHub Actions `Hevy sync` (`.github/workflows/hevy-sync.yml`), in modalità "una sync e poi esci", e scrive su un Postgres gratuito di Neon. Si può lanciare anche a mano da GitHub: Actions → Hevy sync → Run workflow.

Configurazione una tantum (la fa Alessio; i valori non passano mai dal repository):
1. Su [neon.com](https://neon.com) crea un progetto gratuito (regione europea; Postgres 18 se disponibile). Dalla "connection string" `postgresql://UTENTE:PASSWORD@HOST/DATABASE?sslmode=require` ricava i tre valori sotto.
2. Su GitHub: repository → Settings → Secrets and variables → Actions → New repository secret, quattro secrets:

| Secret | Valore |
|---|---|
| `HEVY_API_KEY` | La chiave API Hevy |
| `NEON_JDBC_URL` | `jdbc:postgresql://HOST/DATABASE?sslmode=require` |
| `NEON_DB_USER` | `UTENTE` |
| `NEON_DB_PASSWORD` | `PASSWORD` |

Finché `HEVY_API_KEY` e `NEON_JDBC_URL` mancano, il workflow si salta con un avviso invece di fallire. Le tabelle su Neon le crea Flyway al primo giro. I dati su Neon sono separati da quelli del Postgres locale.

## API REST di lettura (ADR 0015)
In ascolto solo su 127.0.0.1:8080: GET /api/overview (totali, settimane, frequenza per routine), /api/workouts e /api/workouts/{id}, /api/exercises e /api/exercises/{templateId} (progressi, 1RM stimato, recupero pianificato), /api/muscles (serie e volume settimanali per muscolo), /api/routines, /api/measurements. Questi leggono solo i dati salvati. In più: GET /api/routines/{id} (vista completa per la modifica), GET /api/exercise-templates, POST /api/sync ("Sincronizza ora") e PUT /api/routines/{id}, che cambia la scheda **anche su Hevy** (ADR 0018): è spento di default e funziona solo con `GHISA_WRITE_ENABLED=true`, in locale. Prima di scrivere controlla che su Hevy non sia cambiato nulla, salva la versione precedente nella tabella `hevy_write_audit` e poi rilegge. La sync su GitHub Actions non scrive mai. Altri due endpoint (ADR 0019): `GET /api/plans/active, POST /api/plans e POST /api/plans/{id}/phases/{id}/routines (il piano annuale con fasi, ADR 0020: dato nostro, nel database), POST /api/plan-proposals (Claude propone le fasi dell'anno, non salva nulla), POST /api/program-proposals (Claude propone un programma a più giorni: una bozza di scheda per giorno, ADR 0020; non salva nulla), POST /api/routine-proposals` chiede a Claude una bozza di scheda (non scrive niente; gli esercizi si abbinano ai template Hevy per titolo, quelli senza abbinamento sono elencati a parte) e `POST /api/routines` crea una scheda nuova su Hevy, con gli stessi interruttori e controlli, una sola volta e senza nuovi tentativi automatici.
Allenamenti registrati in Ghisa (ADR 0028): `PUT` e `DELETE /api/workouts/{id}`, `GET /api/last-sets` (le serie dell'ultima volta, per esercizio) e `GET /api/workouts/export`. Le letture uniscono i due tipi di allenamento (`source`: `GHISA` o `HEVY`).
Schede proprie (ADR 0029): `GET /api/own-routines`, `PUT` e `DELETE /api/own-routines/{id}` e `POST /api/own-routines/import` (copia le schede di Hevy non ancora importate). Non scrivono su Hevy.

Alimentazione (ADR 0030), sotto `/api/nutrition`: `GET`/`PUT goal` (obiettivo e target stimati, non un consiglio medico), `GET days/{data}`, `PUT`/`DELETE entries/{id}`, `POST days/{data}/copy-from/{altra}`, `GET foods` e `saved-meals` con `PUT`/`DELETE` per id, `POST saved-meals/{id}/log`, `GET export`. Nessun servizio di alimenti esterno; obiettivo, target e medie degli ultimi 7 giorni vanno però a Claude quando usi il coach.

Integratori (ADR 0031), sotto `/api/supplements`: elenco, `GET`/`PUT`/`DELETE {id}` (dose al giorno), `GET days/{data}` con `PUT`/`DELETE days/{data}/{id}` per segnare cosa hai preso, `GET catalog` (cinque voci con fonti) e `GET export`. Informazioni generali, non un consiglio medico; gli integratori attivi e l'aderenza degli ultimi 7 giorni vanno a Claude quando usi il coach.

## Docker (ADR 0025)
Tutta l'app (backend con Claude Code, interfaccia, database locale) con `docker compose up -d --build`; poi `http://127.0.0.1:5173`. Passi della prima volta e accesso dal telefono: [docker.md](docker.md). **Non aprire le porte su Internet.**

## Qualità del codice (ADR 0011)
- Copertura: `mvn verify` produce il rapporto JaCoCo in `target/site/jacoco/index.html`.
- Mutation testing: `mvn -Pmutation test-compile org.pitest:pitest-maven:mutationCoverage` (gira in CI ogni mattina; circa 25 minuti; servono Docker e Postgres di Testcontainers), rapporto in `target/pit-reports/index.html`. Su GitHub: workflow `Mutation testing`, ogni giorno e a mano.
- SonarQube Cloud: analisi nella CI di ogni PR e di `main`, attiva quando esistono il secret `SONAR_TOKEN` e le variabili `SONAR_ORGANIZATION` e `SONAR_PROJECT_KEY` del repository.

## Struttura
Livelli classici di Spring (ADR 0007): `controller` → `service` → `repository`, mai al contrario e senza saltare livelli; lo controlla `LayerDependencyTests`.

Migrazioni Flyway in `src/main/resources/db/migration`. Una migrazione già applicata non si modifica: se ne aggiunge una nuova.
