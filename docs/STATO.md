# Stato del progetto app-ghisa (già app-hevy-insights)

Ultimo aggiornamento: 2026-12-23 (ADR 0018, modifica delle schede). Regola in `CLAUDE.md`, sezione "Status file".
Leggono questo file: Alessio e l'assistente di progetto su claude.ai. Solo fatti verificati; le ipotesi sono marcate.

## Fatto (su `main`)
| Cosa | PR / ADR | Verifica |
|---|---|---|
| Docs di progetto, `.gitignore` | #2 | Nessuna CI al momento della PR (il workflow arriva con #4) |
| Scheletro Maven, Spring Boot 4.1.2, Java 25, CI | #4 | CI verde su `main` |
| ADR 0004: Flyway + Testcontainers (accettata) | #6, #8 | CI verde |
| Dependabot per Maven e GitHub Actions | #10 | CI verde |
| Flyway, Testcontainers, tabella `hevy_workout_raw` (V1), ADR 0005 (accettata) | #12 | CI verde sulla PR e su `main`; 7 test in locale secondo la descrizione della PR |
| Regola del file di stato, `docs/STATO.md` | #16 | Solo documentazione |
| Client Hevy (`HevyClient`) in sola lettura (workout ed eventi, paginazione, retry su 429), contract test; README, `.gitattributes` | #15 | CI verde sulla PR e su `main` (run 42256422866) |
| Linee guida di codice `docs/linee-guida.md`, ADR 0006 proposta | #18 | CI verde su `main` (run 42257789483) |
| ADR 0006 accettata (opzione 3, ibrida), regola 18, client Hevy adeguato alle linee guida (`HevyApiException.statusCode()` ora `OptionalInt`) | #20 | CI verde sulla PR (run 42258472439) e su `main` (run 42260149343) |
| ADR 0007 accettata: package `controller` → `service` → `repository`, più `exception`, `config`, `model` (`dto`), `security`, `utils`; `LayerDependencyTests` | #23 | CI verde su `main` (run 42265118957) |
| Classi rinominate per ruolo; client Hevy = `controller/HevyApiController` (il repository è solo database); criterio model/DTO | #25 | CI verde su `main` (run 42265157454) |
| Regola 19 "una classe, un compito", aggiunta all'ADR 0007 | #28 | CI verde su `main` (run 42266731836) |
| `HevyApiController` diviso per compiti: `controller/hevy` (`HevyHttpClient`, `HevyPageWalker`, `HevyResponseMapper`), `utils/RateLimitRetryPolicy`; nessun cambio di comportamento | #29 | CI verde sulla PR (run 42268241973) e su `main` (run 42269874487); 34 test in locale |
| ADR 0008 proposta: design della sync | #31 | CI verde su `main` (run 42270489208); solo documentazione |
| ADR 0008 accettata (A1 B1 C1 D1 E1+E2), indicazioni di Alessio sui punti non documentati; ADR 0009 accettata (JPA) | #33 | Solo documentazione |
| Sync con Hevy: JPA, migrazione V2, `HevySyncService`, `HevySyncController` (all'avvio e ogni 6 ore) | #35 | CI verde sulla PR (run 42274015768); 41 test in locale |
| Primo giro reale della sync registrato in questo file | #43 | Solo documentazione |
| ADR 0011 accettata; conferma delle classi `public` di `controller/hevy` | #45 | CI verde |
| JaCoCo, PIT (workflow settimanale), SonarQube Cloud in CI | #47 | CI verde su `main` (run 42297385212); prima analisi Sonar riuscita (vedi Verificato) |
| ADR 0012 (repository pubblico, configurazione GitHub) e 0013 (frontend separato, backend monolitico), template di PR e issue, `CODEOWNERS`, `SECURITY.md`, workflow `Dependency review` | #49 | CI verde su `main` (run 42303108304) |
| Soglie bloccanti (ADR 0011, addendum): Quality Gate Sonar, JaCoCo 90% righe / 85% rami, PIT 90% e PIT a ogni PR | #51 | CI verde sulla PR (run 42313184635; PIT run 42313184648: 96 mutazioni, 92 scoperte, 96%) |
| `pit` obbligatorio nel ruleset (con `build`); merge delle PR di Claude a CI verde autorizzato da Alessio | #53 | CI verde sulla PR; ruleset riletto via API |
| Lettura di `.env` in locale (`spring.config.import`), mai nei test | #37 | CI verde sulla PR (run 42276168661) |
| ADR 0010 accettata: GitHub Actions pianificato + Postgres Neon gratuito | #39 | CI verde sulla PR (run 42280114727) |
| Workflow `Hevy sync` ogni 6 ore (minuto 17 UTC) + modalità "una sync e poi esci" | #41 | CI verde sulla PR (run 42280746164); primo giro reale riuscito (vedi Verificato) |

## Verificato
- La CI usa Testcontainers con Postgres 18.6 sul runner GitHub (`ubuntu-latest`): funziona (run della PR #12).
- `flyway-database-postgresql` va dichiarato a parte (versione dal BOM di Boot): verificato nell'ADR 0005.
- API Hevy, dalla spec OpenAPI in `https://api.hevyapp.com/docs/swagger-ui-init.js` (letta il 2026-11-06): header `api-key`; `GET /v1/workouts` e `GET /v1/workouts/events` con `page` e `pageSize` (massimo 10); gli eventi hanno `since` e sono di tipo `updated` (workout completo) o `deleted` (`id`, `deleted_at` facoltativo), dal più recente.
- I workout dell'API **non** hanno tempi di recupero: `rest_seconds` esiste solo nelle routine (stessa spec).

- **Primo giro reale della sync** (2026-11-06, workflow `Hevy sync`, run 42284279135, avvio manuale): riuscito in 48 s compresa la compilazione; "first full load, 1 workouts". Conteggio confermato col connettore Hevy (`workout_count` = 1). Neon: PostgreSQL 18.6, endpoint diretto (senza `-pooler`), migrazioni V1 e V2 applicate da Flyway. I quattro secrets del repository li ha impostati Alessio.
- Recupero: nel workout reale (letto col connettore Hevy) le serie hanno solo `type`, `weight_kg`, `reps`, `rpe`, nessun campo di recupero; c'è `routine_id`, quindi è ricavabile solo il recupero pianificato della routine. Conferma definitiva sul JSON salvato in Neon: non ancora fatta.

- **SonarQube Cloud, prima analisi su `main`** (2026-11-06, letta via API): Quality Gate superato; 0 bug, 0 vulnerabilità, 0 security hotspot, 0 code smell; copertura 98,4% (righe 98,8%, rami 96,6%); duplicazioni 0%; 967 righe di codice. JaCoCo importato, Java 25 riconosciuto.
- **Repository pubblico dal 2026-11-06** (ADR 0012), dopo un controllo di sicurezza pulito su cronologia, messaggi, issue, PR e log. Attivi: ruleset `protect-main` (solo PR, job `build` e `pit` verdi dal 2026-11-07, niente force push né cancellazione), secret scanning con push protection, CodeQL (default setup, suite estesa), aggiornamenti di sicurezza Dependabot, segnalazione privata delle vulnerabilità, auto-merge, cancellazione dei branch dopo il merge.

## Non verificato / da fare
- Linee guida (`docs/linee-guida.md`): basate solo su Ousterhout (sommario) e Fowler (cap. 2 e inizio cap. 3). Effective Java e Pragmatic Programmer (epub) non letti; Khorikov solo indice.
- Limiti di frequenza di Hevy: non documentati (niente 429 né `Retry-After` nella spec). La gestione del 429 nella PR #15 è difensiva, non provata contro Hevy.
- Con un solo workout su Hevy non sono ancora verificabili: paginazione su più pagine, eventi di modifica e cancellazione reali. Non documentati dalla spec; indicazioni di Alessio del 2026-11-06 usate come base, da confermare sui dati reali: `since` si confronta con la data della modifica; eventi tenuti 10 anni (per ora); `updated_at` cambia a ogni modifica; id utente Hevy stabile (per ora).
- ADR 0001 e 0002 del workspace, citate in `CLAUDE.md`: non presenti nel repo `workspace-docs` (su `origin/main` c'è solo il README, controllato il 2026-11-06).
- Maven wrapper (`mvnw`) assente.
- Spring Modulith / Spring AI: versione non ancora fissata nel `pom.xml`.
- Metrica "recovery": osservato il 2026-12-23 col connettore Hevy (non sul JSON salvato su Neon, ancora da controllare): il workout non ha recupero né RPE; `rest_seconds` c'è solo nella routine collegata (`routine_id`), ed è il valore attuale, perché Hevy aggiorna la routine a fine workout. Deciso nell'ADR 0014 (Accettata): solo recupero pianificato.
- Rinomina dell'account GitHub (`NoFortunateSon` → `alessiopalomba`, verificato con `gh api user`): ADR 0004 di `workspace-docs` accettata il 2026-12-23 (opzione 1). GroupId e package passano a `io.github.alessiopalomba` con la PR #61 (issue #60, CI verde letta, `build` locale con 168 test riusciti il 2026-12-23); `workspace-docs`, `platform-infra` e `template-spring-app` già aggiornati. Dopo la rinomina la `Hevy sync` lanciata a mano è riuscita (run 51293257505). Progetto SonarQube Cloud rinominato da Alessio in `alessiopalomba_app-hevy-insights` (variabile `SONAR_PROJECT_KEY` aggiornata il 2026-12-23): sul run CI di `main` Quality Gate PASSED, vedi il log. L'organizzazione Sonar resta `nofortunateson` (non rinominata). Resta da fare: `spring-commons` con il nuovo groupId.

- **Sync pianificata** (letta con `gh run list`, 2026-12-23): 91 run riusciti e 1 fallito su 92. Il fallimento (run 50938258020, 2026-12-22) è un 429 di Maven Central sul parent POM durante la build; il run successivo è riuscito. Dati su Neon non controllati.
- Aggiornamento Dependabot (Spring Boot 4.1.4, `sonar-maven-plugin` 5.9.0.7382, `pitest-maven` 1.31.0): PR #57 mergiata il 2026-12-23 con `build`, `pit` e `dependency-review` verdi sulla PR. CI su `main` dopo il merge: workflow `CI` riuscito (letto il 2026-12-23).

## In corso
- Libreria condivisa: ADR 0003 del workspace (`workspace-docs`) accettata il 2026-11-07: repository pubblico multi-modulo con BOM, pubblicato su Maven Central, versioni SemVer dal tag; il codice generico ci entra su proposta anche se lo usa solo questa app. Nome previsto `spring-commons` (confermato da Alessio il 2026-12-23). Repository non ancora creato: aspetta l'ADR 0004 (`groupId`); per Maven Central Alessio non ha ancora creato account, token e chiave GPG.
- Per i prossimi progetti (ADR 0012): repository template privato `alessiopalomba/template-spring-app` (CI verde, run 42301699357) e script `platform-infra/scripts/configure-github-repo.sh` (PR platform-infra #6 e #8, mergiate; il template fa girare PIT a ogni PR, PR template-spring-app #2). Sui repository privati del piano Free l'auto-merge resta spento.
- ADR 0014 delle metriche: accettata da Alessio il 2026-12-23 con i pareri di Claude (basata su 5 workout reali letti col connettore Hevy).
- ADR 0015 accettata il 2026-12-23: UI in locale (backend su 127.0.0.1, frontend React + TypeScript + Vite in un repo nuovo), API REST, e **scrittura su Hevy** (routine, workout, misure) solo dalla UI locale con salvaguardie; supera l'ADR 0003 sulla sola lettura. Piano a fette nell'ADR; fetta 1 (routine, misure corporee e template di esercizio nella sync, tabella `hevy_resource_raw`, migrazione V3) mergiata con PR #67 (CI verde letta: `build`, `pit`, Sonar). Forme delle 3 liste e dimensione di pagina verificate con GET reali il 2026-12-23 (template: 100 per pagina, 5 chiamate). Primo giro reale della `Hevy sync` dopo il merge (run 51303878259): riuscito, V3 applicata su Neon, "3 routines, 5 body measurements, 452 exercise templates". Contenuto delle righe su Neon non riletto. Fetta 2 (servizio delle metriche e API REST di lettura): mergiata con PR #71, CI verde letta (vedi sotto). Fetta 3 (frontend): repository privato lessiopalomba/app-hevy-insights-ui creato il 2026-12-23, CI verde letta (
pm test, 
pm run build); guardata nel browser con dati reali (panoramica, esercizi, muscoli, dettaglio squat), non verificate le altre pagine né il telefono. Le fette 4-6 non sono fatte.
- Docker (addendum ADR 0015): `Dockerfile`, `compose.yaml`, `.dockerignore`, backend in ascolto su `127.0.0.1` di default (`SERVER_ADDRESS`), job CI `docker` che costruisce l'immagine. Verificato in locale il 2026-12-23: immagine costruita, avvio con un Postgres di prova, `/actuator/health` UP come utente non root, migrazioni V1-V3 applicate. Non provato: `docker compose up` con `.env` reale e Neon. Accesso da remoto: decisione ancora da prendere (addendum). Gli endpoint di scrittura dell'API pubblica Hevy non sono verificati (la spec risponde 404).

- Fetta 2: mvn verify locale riuscito (soglie JaCoCo comprese), test con dati inventati; provata il 2026-12-23 in Docker con i dati reali di Hevy (sync su un Postgres usa e getta, non su Neon): 5 workout, 114 serie, 57.664 kg di volume, squat 80 / 90 / 92,5 kg con 1RM stimato 101 / 114 / 117 kg e recupero pianificato 150 s; il numero di serie coincide con quello letto col connettore Hevy. Non confrontati con i tuoi numeri a mano: volume e 1RM Epley sono le definizioni dell'ADR 0014, da controllare con te.

- ADR 0016 accettata il 2026-12-23: l'app diventa **Ghisa**, indipendente da Hevy (Hevy solo come fonte di importazione), con Claude Code locale nell'app, catalogo esercizi da ree-exercise-db (Unlicense) e scrittura su Hevy mantenuta in parallelo come ponte. Rinomina completata il 2026-12-23: repository GitHub `app-ghisa` (PR #77) e `app-ghisa-ui` (PR #1), package `io.github.alessiopalomba.ghisa`, artifact, immagine Docker, prefisso `ghisa.*`, variabili `GHISA_USER_ID`, `GHISA_ENV_FILE` e `GHISA_SYNC_SCHEDULED`; cartelle locali spostate; progetto Sonar `alessiopalomba_app-ghisa` (ora privato; Quality Gate PASSED letto nel log del run 51323823593). Database e utente locali `ghisa` e variabile `GHISA_DB_PASSWORD`: PR di `platform-infra` #11 e questa (issue #78). Resta `nofortunateson` come chiave dell'organizzazione Sonar (funziona). Dopo la rinomina la `Hevy sync` è riuscita (run 51324415179). Non verificati: termini d'uso per lanciare Claude Code da un'app, opzioni della sua riga di comando, copertura e qualità del catalogo.
- ADR 0017 accettata il 2026-12-23: riepilogo d'ingresso GET /api/summary con regole fisse (soglie = ipotesi di Claude, da tarare), infortuni /api/injuries (migrazione V4; stima del medico mai sostituita da quella di Claude), 1RM 
ull invece di 0, controllo dell'header Host su /api/**. Mergiato con la PR #81 (pit e gli altri check verdi sulla PR; workflow CI su main riuscito dopo il merge). Frontend: pagine Oggi e Infortuni, repo UI PR #2 (build verde).
- Chat con Claude Code (issue #82, PR #83 mergiata: tutti e 8 i check verdi letti sulla PR; CodeQL aveva segnalato la cartella di lavoro nella cartella temporanea di sistema, spostata in `~/.ghisa/claude-work`): POST /api/chat e POST /api/injuries/{id}/advice, processo claude -p senza strumenti, contesto su standard input, controlli e limiti nell'addendum dell'ADR 0017. Provato in locale il 2026-12-23 con il vero Claude Code e i dati reali: chat 16 s, stima infortunio 13 s, circa 0,03 USD nozionali a chiamata. Test con esecutore finto e con processi veri; CI da leggere sulla PR. Non fatti: pagina di chat e pulsanti nel frontend, salvataggio della stima di Claude dalla UI, schede nuove proposte da Claude, catalogo esercizi.
ull invece di 0 quando non c'è stima, controllo dell'header Host su /api/** e scritture solo JSON. Test con dati inventati e Postgres vero in locale; CI da leggere sulla PR. Non fatti: chat con Claude Code, frontend di riepilogo e infortuni, catalogo esercizi.

- ADR 0018 accettata il 2026-12-23 (decisioni di Alessio): modifica delle schede da Ghisa, scritta su Hevy e sempre allineata (Hevy resta la fonte; Claude suggerisce, non scrive). Fatti letti da `developers.hevy.com/openapi.json` (v0.0.1): `PUT /v1/routines/{id}` sostituisce tutta la routine, nessun campo versione, la lettura non restituisce le note della routine. Fetta A (issue #84, PR in corso): `GET /api/routines/{id}`, `GET /api/exercise-templates`, `PUT /api/routines/{id}` (flag `ghisa.write.enabled` spento di default, validazione, controllo di `updated_at` su Hevy, riga di audit con la versione precedente in `hevy_write_audit` migrazione V5, risposta di Hevy salvata), `POST /api/sync` ("Sincronizza ora"). Verificato in locale il 2026-12-23: 250 test e soglie JaCoCo, PIT 95% (716 mutazioni, soglia 90%), revisione di sicurezza del percorso di scrittura senza difetti trovati (flag spento di default, solo JSON, controllo Host, id limitato a lettere/cifre/trattini prima di entrare nell URL, chiave mai in log né errori, riga di audit scritta prima dell invio, un solo aggiornamento alla volta). Test con dati inventati, Postgres vero e Hevy finto; nessuna chiamata reale a Hevy. Il frontend della fetta B è nella PR app-ghisa-ui#7, da mergiare dopo questa. Non fatte: editor nella UI (fetta B), proposte di Claude e suggerimento in Oggi (fetta C), allenamenti e misure (fetta D). **Non verificato contro Hevy vero:** se un campo omesso va perso, cosa succede a cartella e note della routine, il formato esatto della risposta (oggetto o array), i limiti di frequenza.

## Decisioni in attesa di Alessio
- Per la prima scrittura reale serve una scheda di prova in Hevy ("Ghisa prova", creata da Alessio) e `GHISA_WRITE_ENABLED=true` solo in locale; senza, la modifica resta spenta (ADR 0015, 0018).
- Mapping esercizio→gruppo muscolare: da template Hevy se disponibile, altrimenti tabella proposta da Claude da correggere.
- La sync parte da `HevySyncController` (classe nuova) invece che da `HevyApiController`, per la regola 19: da confermare, oppure si accorpano (ADR 0008, sezione Implementazione).

## Per il coordinatore
- Nessuna richiesta.
