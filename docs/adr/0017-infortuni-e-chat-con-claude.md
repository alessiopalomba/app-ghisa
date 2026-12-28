# ADR 0017 - Infortuni, riepilogo d'ingresso e chat con Claude

Stato: Accettata (2026-12-23). Le scelte di Alessio sono indicate come tali; le altre sono di Claude e restano modificabili con un ADR successivo.

## Contesto
Alessio vuole che all'apertura dell'app compaia "a che punto sono, cosa migliorare e come", che si possano registrare gli infortuni (come sta la zona, tipo di infortunio, tempi di recupero stabiliti da Claude o inseriti a mano dopo la visita) e che Claude abbia sempre il contesto dei dati per consigliare e creare schede (ADR 0016).

## Decisioni

### Riepilogo d'ingresso (`GET /api/summary`)
- **Regole fisse e testate, non il parere di Claude.** Il riepilogo è calcolato dal backend dai dati salvati; Claude spiega e consiglia nella chat, ma non decide cosa compare. Così lo stesso dato dà sempre lo stesso riepilogo e le soglie si discutono e si cambiano in un solo posto.
- Soglie (ipotesi di Claude, da tarare su più dati; con 5 workout reali la maggior parte dei segnali non è ancora significativa):
  - meno di 3 workout: nessun giudizio, solo l'avviso "dati ancora pochi";
  - fermo: oltre 14 giorni dall'ultimo workout; con un infortunio aperto il segnale è sostituito da quello dell'infortunio;
  - scheda in ritardo: giorni dall'ultima volta oltre 1,5 volte l'intervallo abituale (serve almeno 2 sedute della stessa scheda);
  - fermo su un esercizio: da 3 sedute in poi, 1RM stimato dell'ultima non oltre l'1% sopra la precedente; progresso: oltre il 2% sopra la prima;
  - spinta/trazione: almeno 12 serie nelle ultime 4 settimane con dati e rapporto oltre 1,5;
  - volume in calo: ultima settimana sotto il 70% della media delle 3 precedenti (servono 4 settimane).
- Un esercizio senza stima di 1RM (13 o più ripetizioni, a corpo libero) ha 1RM `null`, non 0, e viene saltato dai confronti.

### Infortuni (`/api/injuries`)
- Tabella propria `injury` (migrazione V4): zona, tipo (muscolo, tendine, articolazione, osso, altro), descrizione, **come sta ora** (testo libero), stato (in corso, in recupero, risolto), muscoli coinvolti, data d'inizio, stima dei giorni di recupero con **fonte** (medico o Claude) e giorno in cui è stata data, data di risoluzione.
- **La stima del medico (scelta di Alessio: tempi "messi a mano dopo essere andato dal medico") non viene mai sostituita da quella di Claude**: il backend rifiuta con 400 il passaggio da medico a Claude; per cambiarla la modifica l'utente a mano.
- La stima di Claude è generica e **non medica**: l'interfaccia lo scrive ogni volta, e se la data prevista è passata il riepilogo manda dal medico. L'app non fa diagnosi.
- Rientro previsto = giorno della stima + giorni; cambiando giorni o fonte il conto riparte da oggi. Nessuna cancellazione: un infortunio finito si segna "risolto" (resta nella storia).
- I muscoli coinvolti sono chiavi dei gruppi muscolari di Hevy (es. `shoulders`), salvate come elenco separato da virgole: scorciatoia accettata finché i gruppi vengono da Hevy; con il catalogo proprio (ADR 0016, passo C) diventeranno una tabella.
- Con un infortunio aperto: nessun invito a progredire sugli esercizi di quei muscoli, e un avviso con gli esercizi recenti che li lavorano.

### Protezione dell'API locale
L'API ora accetta anche scritture e dati sulla salute, quindi non basta ascoltare su 127.0.0.1: una pagina web aperta nel browser potrebbe parlarle. Perciò:
- le richieste a `/api/**` sono accettate solo se l'header `Host` è `127.0.0.1`, `localhost` o `[::1]` (configurabile con `ghisa.security.allowed-hosts`); difende dal "DNS rebinding";
- le scritture accettano solo `application/json`, che da un altro sito richiede una richiesta preliminare CORS, che non concediamo mai (415 altrimenti).
Per l'accesso da remoto (server di casa) servirà un ADR a parte: login, HTTPS e rete privata.

### Chat con Claude (prossima PR; scelte già prese)
- Il backend lancia il programma `claude` (Claude Code installato, accesso già fatto da Alessio con il suo abbonamento) in modo non interattivo: `claude -p --output-format json`, **senza nessuno strumento** (`--tools ""`), senza memoria di sessione, con un tetto di spesa e un timeout. Il contesto (riepilogo, metriche, infortuni, schede) viene messo nel testo inviato da standard input; i comandi sono sempre un elenco di argomenti, mai una stringa di shell.
- Perché niente strumenti: provato il 2026-12-23 con Claude Code 2.1.351, lo strumento di lettura file legge anche fuori dalla cartella di lavoro (letto `C:\Windows\win.ini`), mentre senza strumenti non c'è nulla da escludere. I dati personali di Alessio non vanno perciò in file letti da Claude: stanno solo nel testo della richiesta.
- **Limite noto**: con l'abbonamento non si riesce a isolare Claude Code dalle istruzioni e dalla memoria personali di Alessio (`~/.claude`): provate le opzioni `--setting-sources`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY` e `CLAUDE_CODE_DISABLE_CLAUDE_MDS`, senza effetto. `--bare` le isolerebbe ma non usa l'abbonamento (richiede una chiave API). Mitigazione: un prompt di sistema fisso che dice di agire solo da allenatore di Ghisa.
- **Termini d'uso (letti il 2026-12-23 su code.claude.com)**: vietato a terzi offrire l'accesso con l'account Claude.ai nei propri prodotti o instradare le credenziali di altri; consentito all'utente finale usare il programma Claude Code non modificato con il proprio abbonamento. Un'app personale che lancia il programma non modificato per il solo uso del suo proprietario non è citata esplicitamente: la lettura di Claude è che non sia vietata, ma non è una conferma. Regole che ne derivano: l'app non tocca mai le credenziali, non si condivide né si ospita per altre persone; se Alessio vorrà condividerla serve la chiave API.

## Conseguenze
- Nuova tabella `injury` (V4), nuove classi di regole nel service, `SummaryController` e `InjuryController`, filtro `LocalHostFilter`.
- Cambia l'API: `oneRepMaxKg` di un punto dello storico può essere `null`; il frontend deve gestirlo.
- Le soglie del riepilogo sono ipotesi: vanno riviste quando ci saranno più allenamenti.
- La parte della chat (processo `claude`, endpoint, stima di Claude per un infortunio, schede proposte) è nella PR successiva.

## Addendum 2026-12-23: la chat com'è stata realizzata
- `POST /api/chat`: il frontend manda tutta la conversazione (al massimo 20 messaggi, 4.000 caratteri l'uno, 20.000 in totale, l'ultimo dell'utente, solo ruoli `user` e `assistant`); il backend non conserva nulla. Il contesto (segnalazioni, ultimi 8 allenamenti, fino a 25 esercizi con le ultime 4 sedute, schede, ultime 3 misure, infortuni) è un testo di al massimo 14.000 caratteri scritto da `ChatContextService`.
- `POST /api/injuries/{id}/advice`: chiede a Claude **un solo oggetto JSON** (giorni stimati o `null`, motivazione, se può riprendere `NOT_YET`/`CAREFULLY`/`YES`, piano a tappe, cosa evitare, segnali per fermarsi). La risposta è controllata campo per campo (giorni da 1 a 730, voci e lunghezze limitate) e se non torna si risponde 503 invece di mostrarla. L'avviso "non è una valutazione medica" lo scrive l'app, mai Claude.
- Il processo: `claude -p --output-format json --tools "" --permission-mode dontAsk --no-session-persistence --strict-mcp-config --max-budget-usd 0.5 --append-system-prompt <testo fisso>`, avviato con elenco di argomenti in una cartella vuota nella home dell'utente (`~/.ghisa/claude-work`, non nella cartella temporanea condivisa: CodeQL aveva segnalato la lettura da parte di altri utenti locali), con `HEVY_API_KEY`, `GHISA_DB_PASSWORD` e `SONAR_TOKEN` tolti dall'ambiente, un solo processo alla volta, 3 minuti di tempo e 256 KB di risposta al massimo. Il testo dell'utente va solo su standard input.
- La stima di Claude non viene salvata da sola: la UI la mostra e la salva (come "stima di Claude, non medica") solo se Alessio lo chiede e solo se non c'è già una stima del medico.
- Provato il 2026-12-23 con Claude Code 2.1.351 e i dati reali di Alessio: la chat ha risposto in 16 secondi (~0,03 USD nozionali), la stima dell'infortunio in 13 secondi. Un argomento vuoto (`--tools ""`) arriva intatto al programma anche su Windows (test sul programma vero, non solo sul finto).
- Limite che resta: il tempo di risposta (10-60 secondi) e l'impossibilità di isolare Claude dalle istruzioni personali di Alessio in `~/.claude` (vedi sopra).

## Addendum (2026-12-28): modello e consumo (chiesto da Alessio)

| Richiesta | Modello | Sforzo |
|---|---|---|
| Chat | sonnet | low |
| Consiglio su un infortunio | sonnet | high |
| Scheda, programma | sonnet | medium |
| Piano dell'anno | opus | medium |

Sono scelte iniziali di Claude, da rivedere guardando la qualità delle risposte. In più: `--system-prompt` (sostituisce le istruzioni di Claude Code, al posto di `--append-system-prompt`), `--disable-slash-commands`, `--setting-sources ""`. Misurato con `claude` 2.1.356 e dati inventati: da ~9.660 a ~6.620 token in ingresso per richiesta; i nomi `sonnet`, `opus` e `haiku` hanno risolto in Sonnet 5.6 e Haiku 5.5 (Opus verificato a parte).
