# app-ghisa

[![CI](https://github.com/alessiopalomba/app-ghisa/actions/workflows/ci.yml/badge.svg)](https://github.com/alessiopalomba/app-ghisa/actions/workflows/ci.yml) [![Mutation testing](https://github.com/alessiopalomba/app-ghisa/actions/workflows/mutation.yml/badge.svg)](https://github.com/alessiopalomba/app-ghisa/actions/workflows/mutation.yml) ![Java 25](https://img.shields.io/badge/Java%2025-orange) ![Spring Boot 4](https://img.shields.io/badge/Spring%20Boot%204-6db33f)

**Ghisa** è un diario di allenamento e alimentazione da tenere sul proprio computer, pensato per il telefono. Backend Java/Spring e Postgres; l'interfaccia React è in [web/](web/).

## Cosa fa
- **In palestra:** scheda del giorno, serie con un tocco partendo dalla volta prima, timer di recupero, funziona senza rete.
- **Schede e piano:** schede di Ghisa (quelle di Hevy si importano), piano a fasi, infortuni, carichi, volume e frequenza.
- **Cibo:** obiettivo stimato di calorie e macro, diario, pasti salvati.
- **Integratori:** lista del giorno e catalogo con fonti.
- **Coach (facoltativo):** Claude legge un riassunto dei tuoi dati e propone schede e programmi.

## Com'è
Schermate dell'ambiente di prova: tutti i dati sono inventati.

<img src="docs/img/home.png" width="260" alt="Oggi: fase del piano e prossima scheda">
<img src="docs/img/allenati.png" width="260" alt="Allenamento in corso con le serie della volta prima">
<img src="docs/img/schede.png" width="260" alt="Elenco delle schede">
<img src="docs/img/progressi.png" width="260" alt="Totali e volume settimanale">
<img src="docs/img/cibo.png" width="260" alt="Diario del giorno con calorie e macro">
<img src="docs/img/integratori.png" width="260" alt="Integratori con avviso di dose alta">

## Provarlo con dati inventati
Servono JDK 25, Maven, Docker, Node 24, Git Bash (su Windows) e questo repository. Non servono chiavi né `.env`.

```bash
# resta in primo piano
backend/scripts/try.sh backend
# in un secondo terminale, quando il backend è partito
backend/scripts/try.sh seed
cd web
npm ci
GHISA_API_URL=http://127.0.0.1:8081 npm run dev -- --port 5174 --strictPort
```

Poi apri http://127.0.0.1:5174. Per cancellare il database di prova: `backend/scripts/try.sh down`.

Per usarlo davvero, con Docker: [docs/docker.md](docs/docker.md). **Non aprire le porte su Internet.**

## Limiti
- Mai provato su un iPhone o un Android veri: le schermate sono prese da un browser largo 390 px.
- Pensato per una persona sola. La registrazione con Google è aperta di base (`GHISA_SIGNUP_OPEN=false` la chiude); con più account veri non è stato provato.
- Niente notifiche e niente lettura di codici a barre.
- Obiettivi, formule e integratori sono informazioni generali, verificate solo in parte: non sono consigli medici.
- L'importazione da Hevy richiede Hevy Pro. Il coach richiede un proprio abbonamento Claude; usandolo, un riassunto dei dati va ad Anthropic.
- Interfaccia solo in italiano.
- Licenza [MIT](LICENSE): il codice si può riusare, con l’avviso di copyright. Il catalogo degli esercizi è invece © [MoveKit](https://movekit.com), CC BY 4.0: vedi [NOTICE](NOTICE).

## Per chi sviluppa
Backend a strati controllato da test, migrazioni Flyway, Testcontainers, JaCoCo, PIT e SonarQube in CI. Comandi, configurazione e API: [docs/sviluppo.md](docs/sviluppo.md). Scelte: [docs/adr](docs/adr). Stato: [docs/STATO.md](docs/STATO.md).
