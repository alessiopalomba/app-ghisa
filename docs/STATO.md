# Stato del progetto app-ghisa

Ultimo aggiornamento: 2026-12-29 (ciclo 2 unito e installato). Regola in `CLAUDE.md`, sezione "Status file".
Leggono questo file: Alessio e l'assistente di progetto su claude.ai. Solo lo stato attuale e fatti verificati; le ipotesi sono marcate. La storia è in `stato-storico.md`.

## Fatto (su `main`)
- Sincronizzazione da Hevy, metriche, API, interfaccia web, login con Google, piano annuale, archivio, coach con Claude Code, profilo, memoria e conversazioni, tutto su Docker (ADR 0003-0027).
- **Ciclo 1 (ADR 0028, accettata dal PM):** allenamenti registrati in Ghisa (V15), schermata «Allenati», apertura e registrazione senza rete, timer di recupero, aggiungi/sostituisci/togli esercizio. PR app-ghisa #139 e app-ghisa-ui #63, #64, #65, unite a check verdi.
- **Ciclo 2 (issue #141, ADR 0029, accettata dal PM):** schede proprie (V16), API `/api/own-routines`, importazione da Hevy e interfaccia. PR app-ghisa #142 e app-ghisa-ui #67 unite.
- **Ghisa in uso aggiornato al ciclo 2** il 2026-12-29: `/actuator/health` UP, migrazione V16. Non provato su un telefono vero.
- Correzione sul ramo `claude/141-late-routines` (non ancora unita): la copia importata e la scheda Hevy d'origine contano come una sola nei riepiloghi e nel contesto del coach (niente falso «scheda in ritardo»).
- **Ciclo 3 (issue #144, ADR 0030):** alimentazione con obiettivo stimato, diario, alimenti e pasti salvati (V17), pagina «Cibo»; PR app-ghisa #145 e app-ghisa-ui #68 unite e installate sul Ghisa in uso il 2026-12-29 (health UP). Collaudo con dati inventati in due giri. Non provato su telefono vero né con il coach dal vivo; formule verificate solo in parte (vedi ADR). Restano i punti minori in issue #146: sul ramo `claude/146-targets` (non unito, 2026-12-29) l'avviso minorenni/sottopeso anche con calorie manuali e il minimo per proteine e grassi.
- **Ciclo 4 (issue #149, ADR 0031):** integratori (V18), checklist del giorno in «Cibo», pagina di gestione, catalogo con fonti, riassunto per il coach; PR app-ghisa #150 e app-ghisa-ui #70 unite (2026-12-29). Collaudo con dati inventati. Non provato su telefono vero né con il coach dal vivo; limiti delle fonti nell’ADR; minori in issue #151.
- **Ciclo 5, parte dimostrativa (ramo `claude/ciclo5-readme`, non unito, 2026-12-29):** dati di prova più ricchi, schermate in `docs/img`, README breve, dettaglio tecnico in `sviluppo.md`. Verificato con `scripts/try.sh` (seed eseguito due volte su database vuoto); CI non letta.
- Il repository `app-ghisa-ui` è pubblico.
- CI: su `main` obbligatori `build`, `docker`, `dependency-review`; PIT solo col cron del mattino.

## Verificato nel ciclo 1
- Collaudo su ambiente di prova (dati inventati, 390 px): i difetti gravi e medi trovati sono corretti (scritture contemporanee, date e durata sbagliate, serie perse con «Sostituisci»). Revisione finale: nessun «blocca».
- Allenamento senza rete (backend e interfaccia spenti, `vite preview`): si inizia, si termina, resta in coda e arriva una volta sola.
- Pagine Piano, Infortuni, Schede e Archivio senza scorrimento orizzontale; dopo le cancellazioni si aggiornano (issue ui#37 chiusa).
- **Ghisa in uso aggiornato** il 2026-12-29: copia cifrata del database fatta, `docker compose up -d --build` con il `.env` vero, `/actuator/health` UP, migrazione da V14 a V15, pagine 200, `/api` senza accesso 401. Immagini precedenti salvate come `:precedente`.

## Non verificato / da fare
- **Telefono:** niente provato su un iPhone vero (installazione, icona, uso senza rete, schermo acceso, vibrazione, tema scuro); Tailscale e service worker dietro nginx/Tailscale.
- **Accesso:** login Google vero, sessione scaduta vera, secondo utente, interfaccia per un utente ordinario, scritture attraverso nginx.
- **Ciclo 1:** nessun giro PIT completo su `main` dopo il merge (il primo è il cron di domattina); ritorno all'immagine precedente non provato; allenamento di Ghisa e di Hevy insieme con dati veri; creazione di piano e infortunio dai moduli della UI.
- **Hevy vero:** campo omesso in un `PUT`, note e cartella della scheda, `folder_id` conservato, programma a più giorni, limite di schede, cartelle oltre la seconda pagina, archiviazione di cartella, passaggio di fase. Paginazione ed eventi di modifica/cancellazione su più pagine; limiti di frequenza (429 mai visto).
- **Claude:** risposta nel contenitore, contesto del coach dal vivo con gli allenamenti di Ghisa, qualità sportiva delle proposte, principi di allenamento delle istruzioni (non verificati su fonti), termini d'uso per lanciare Claude Code da un'app.
- **Numeri:** volume e 1RM da confrontare a mano; soglie del riepilogo da tarare (ipotesi); recupero sul JSON salvato su Neon non controllato.
- **Altro:** rilascio con tag `v*` non provato; linee guida basate solo su Ousterhout e Fowler (parziali); ADR 0001 e 0002 del workspace assenti; `mvnw` assente; repository `spring-commons` non creato (mancano account e chiave per Maven Central); copertura del catalogo `free-exercise-db`.

## In corso
- Issue app-ghisa-ui#66: allenamento senza proprietario se due account usano lo stesso telefono, `sw.js` dopo un ritorno indietro, due ritocchi alla pagina Piano. Da fare prima di invitare altri.
- Sonar: 1 segnalazione aperta precedente al ciclo (`NoteProposal.java`, S8786, regex lenta). L'interfaccia non ha un progetto Sonar.

## Decisioni in attesa di Alessio
- ADR 0024 (Proposta, issue #117): piano su Google Calendar (permesso, cifratura del token, cosa scrivere, app «Testing» o «In produzione»). Nessun codice.
- Licenza: i due repository pubblici non hanno `LICENSE`.
- La cronologia pubblica dei due repository ha molti commit con l'indirizzo email personale come autore; i commit recenti usano il noreply. Toglierlo richiede di riscrivere la cronologia.
- ADR 0021: client OAuth e Tailscale, passi in `accesso-dal-cellulare.md` (stato non verificato da qui).
- La sync parte da `HevySyncController` invece che da `HevyApiController` (ADR 0008): confermare o accorpare.

## Per il coordinatore
- Nessuna richiesta.
