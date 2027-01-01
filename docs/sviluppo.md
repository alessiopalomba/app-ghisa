# Sviluppo: dettagli tecnici

Stato del progetto: [STATO.md](STATO.md). Regole di lavoro per Claude Code: [CLAUDE.md](../CLAUDE.md). Decisioni: [adr/](adr). La numerazione degli ADR parte da 0003 perché 0001 e 0002 sono ADR del workspace.

## Prerequisiti
- JDK 25 (build OpenJDK). Se `JAVA_HOME` punta a un JDK più vecchio, Maven fallisce con `release version 25 not supported`.
- Maven 3.9 (il wrapper `mvnw` non c'è ancora).
- Docker Desktop acceso: serve ai test (Testcontainers) e al Postgres locale.
- Per la sync: una chiave API Hevy (solo utenti Hevy Pro, da https://hevy.com/settings?developer).

## Configurazione
Copia `.env.example` in `.env` nella radice del repository (ignorato da Git) e riempi i valori dal gestore di password. L'app legge `.env` all'avvio dalla cartella da cui parte, o dal percorso in `GHISA_ENV_FILE` (`spring.config.import` in `application.yaml`); le variabili d'ambiente vere hanno la precedenza, quindi in un ambiente di esecuzione basta impostarle lì. I test non leggono mai `.env`.

| Variabile | Uso |
|---|---|
| `HEVY_API_KEY` | Chiave API Hevy. È una password: mai nei log, nei test o in Git. |
| `GHISA_USER_ID` | Facoltativa: UUID dell'unico utente (default in `application.yaml`). |
| `GHISA_DB_PASSWORD` | Password dell'utente `ghisa` del Postgres di `platform-infra`. |

L'app parte anche senza `HEVY_API_KEY`: la chiave viene controllata solo quando si chiama Hevy.

## Comandi
- Build e test: in `backend/`, `mvn verify` (avvia Postgres 18.6 con Testcontainers; nessuna chiamata alla vera API Hevy).
- Avvio locale: prima `docker compose up -d --wait` in `platform-infra`, poi, in `backend/`, `GHISA_ENV_FILE=../.env mvn spring-boot:run` (Git Bash; il `.env` sta nella radice). Porta 8080, health su `/actuator/health`. Con `HEVY_API_KEY` impostata, la sync programmata con Hevy parte solo dopo un primo import avviato a mano.

## API REST di lettura (ADR 0015)
In ascolto solo su 127.0.0.1:8080: GET /api/overview (totali, settimane, frequenza per routine), /api/workouts e /api/workouts/{id}, /api/exercises e /api/exercises/{templateId} (progressi, 1RM stimato, recupero pianificato), /api/muscles (serie e volume settimanali per muscolo), /api/routines, /api/measurements. Questi leggono solo i dati salvati. In più: GET /api/routines/{id} (vista completa di una scheda Hevy importata), GET /api/exercise-templates, POST /api/sync («Importa da Hevy» / «Sincronizza ora») e GET /api/sync (`imported`): la sync programmata parte solo dopo un primo import a mano (ADR 0008, aggiunta). Da Hevy Ghisa legge soltanto: non scrive mai (ADR 0036). Altri endpoint (ADR 0019, 0036): `GET /api/plans/active, POST /api/plans e POST /api/plans/{id}/phases/{id}/routines (il piano annuale con fasi, ADR 0020: dato nostro, nel database), POST /api/plan-proposals (Claude propone le fasi dell'anno, non salva nulla), POST /api/program-proposals (Claude propone un programma a più giorni: una bozza di scheda per giorno, ADR 0020; non salva nulla), POST /api/routine-proposals` chiede a Claude una bozza di scheda (non scrive niente; gli esercizi si abbinano ai template Hevy per titolo, quelli senza abbinamento sono elencati a parte). Le bozze confermate si salvano come schede di Ghisa.
Allenamenti registrati in Ghisa (ADR 0028): `PUT` e `DELETE /api/workouts/{id}`, `GET /api/last-sets` (le serie dell'ultima volta, per esercizio) e `GET /api/workouts/export`. Le letture uniscono i due tipi di allenamento (`source`: `GHISA` o `HEVY`).
Schede proprie (ADR 0029): `GET /api/own-routines`, `PUT` e `DELETE /api/own-routines/{id}` e `POST /api/own-routines/import` (copia le schede di Hevy non ancora importate). Non scrivono su Hevy.

Alimentazione (ADR 0030), sotto `/api/nutrition`: `GET`/`PUT goal` (obiettivo e target stimati, non un consiglio medico), `GET days/{data}`, `GET eaten` (alimenti già mangiati), `PUT`/`DELETE entries/{id}`, `POST days/{data}/copy-from/{altra}`, `GET foods` e `saved-meals` con `PUT`/`DELETE` per id, `POST saved-meals/{id}/log`, `GET export`. Nessun servizio di alimenti esterno; obiettivo, target e medie degli ultimi 7 giorni vanno però a Claude quando usi il coach.

Integratori (ADR 0031), sotto `/api/supplements`: elenco, `GET`/`PUT`/`DELETE {id}` (dose al giorno), `GET days/{data}` con `PUT`/`DELETE days/{data}/{id}` per segnare cosa hai preso, `GET catalog` (cinque voci con fonti) e `GET export`. Informazioni generali, non un consiglio medico; gli integratori attivi e l'aderenza degli ultimi 7 giorni vanno a Claude quando usi il coach.

## Docker (ADR 0025)
Tutta l'app (backend con Claude Code, interfaccia, database locale) con `deploy/deploy.sh`; poi `http://127.0.0.1:5173`. Passi della prima volta, aggiornamento e accesso dal telefono: [docker.md](docker.md). **Non aprire le porte su Internet.**

## Qualità del codice (ADR 0011)
- Copertura: `mvn verify` produce il rapporto JaCoCo in `backend/target/site/jacoco/index.html`.
- Mutation testing: `mvn -Pmutation test-compile org.pitest:pitest-maven:mutationCoverage` (gira in CI il lunedì mattina; circa 25 minuti; servono Docker e Postgres di Testcontainers), rapporto in `backend/target/pit-reports/index.html`. Su GitHub: workflow `Mutation testing`, ogni lunedì e a mano.
- SonarQube Cloud: analisi nella CI di ogni PR e di `main`, attiva quando esistono il secret `SONAR_TOKEN` e le variabili `SONAR_ORGANIZATION` e `SONAR_PROJECT_KEY` del repository.

## Struttura
Come in `template-app`: `backend/` (modulo Maven, Dockerfile, `openapi.json`, `scripts/`), `web/` (interfaccia), `deploy/` (`compose.yaml`, `deploy.sh`, `test-deploy.sh`).

Livelli classici di Spring (ADR 0007): `controller` → `service` → `repository`, mai al contrario e senza saltare livelli; lo controlla `LayerDependencyTests`.

Dentro `controller`, `service`, `repository`, `model` e `model/dto` le classi sono raggruppate per argomento, con i nomi delle cartelle di `web/src/features` (`coach`, `exercises`, `history`, `nutrition`, `onboarding`, `plan`, `profile`, `routines`, `supplements`, `today`, `week`) più `account`, `hevy` e `metrics`; `service/coach` ha anche `parser` e `context`. Le classi di confine con Hevy restano nella radice di `controller` (`controller/hevy` contiene solo i loro aiutanti). Un argomento nuovo in `model/dto` va aggiunto anche in `OpenApiConfiguration`.

Migrazioni Flyway in `backend/src/main/resources/db/migration`. Una migrazione già applicata non si modifica: se ne aggiunge una nuova.
