# Stato del progetto app-ghisa

Ultimo aggiornamento: 2026-12-31 (fette 0 e 1 della #175 unite e installate, schema V22).
Leggono questo file: Alessio e l'assistente di progetto su claude.ai. Solo lo stato attuale e fatti verificati; le ipotesi sono marcate. La storia è in `stato-storico.md`.

## Fatto (su `main`)
- Sincronizzazione da Hevy, metriche, API, interfaccia web, login con Google, piano annuale, archivio, coach con Claude Code, profilo, memoria e conversazioni, tutto su Docker (ADR 0003-0027).
- **Ciclo 1 (ADR 0028, accettata dal PM):** allenamenti registrati in Ghisa (V15), schermata «Allenati», apertura e registrazione senza rete, timer di recupero, aggiungi/sostituisci/togli esercizio. PR app-ghisa #139 e app-ghisa-ui #63, #64, #65, unite a check verdi.
- **Ciclo 2 (issue #141, ADR 0029, accettata dal PM):** schede proprie (V16), API `/api/own-routines`, importazione da Hevy e interfaccia. PR app-ghisa #142 e app-ghisa-ui #67 unite.
- **Ghisa in uso aggiornato al ciclo 2** il 2026-12-29: `/actuator/health` UP, migrazione V16. Non provato su un telefono vero.
- **Ciclo 3 (issue #144, ADR 0030):** alimentazione con obiettivo stimato, diario, alimenti e pasti salvati (V17), pagina «Cibo»; PR app-ghisa #145 e app-ghisa-ui #68 unite e installate sul Ghisa in uso il 2026-12-29 (health UP). Collaudo con dati inventati in due giri. Non provato su telefono vero né con il coach dal vivo; formule verificate solo in parte (vedi ADR). Restano i punti minori in issue #146: sul ramo `claude/146-targets` (non unito, 2026-12-29) l'avviso minorenni/sottopeso anche con calorie manuali e il minimo per proteine e grassi.
- **Ciclo 4 (issue #149, ADR 0031):** integratori (V18), checklist del giorno in «Cibo», pagina di gestione, catalogo con fonti, riassunto per il coach; PR app-ghisa #150 e app-ghisa-ui #70 unite (2026-12-29). Collaudo con dati inventati. Non provato su telefono vero né con il coach dal vivo; limiti delle fonti nell’ADR; minori in issue #151.
- **Ciclo 5, parte dimostrativa:** dati di prova più ricchi, schermate in `docs/img`, README breve (PR #152, #153).
- **Ciclo 6 (issue app-ghisa-ui #73, #75):** note dell'esercizio, tipo di serie e RPE in allenamento; correzione di un allenamento finito (solo con rete). PR app-ghisa-ui #74 e #76 unite; collaudo con dati inventati, revisione senza «blocca». **Ghisa in uso aggiornato** il 2026-12-30 (copia del database fatta, health UP). Non provato su telefono. Minori in app-ghisa-ui#77.
- **Sync su Neon rimossa** (2026-12-30, ADR 0010 superato): workflow e modalità «una sync e poi esci» tolti. Dati e secrets su Neon e GitHub non cancellati. Licenza MIT aggiunta ai due repository.
- **Verificato il 2026-12-30** (ambiente di prova): piano e infortunio creati dai moduli (proposta di Claude simulata); volume, carico massimo e 1RM uguali a un calcolo indipendente.
- L'interfaccia è in `web/` (ADR 0032, issue #159); `app-ghisa-ui` è fermo, da archiviare quando lo decide Alessio.
- CI: su `main` obbligatori `build`, `docker`, `dependency-review`; PIT il lunedì mattina (cron) o a mano.

- **Fase D, fetta 1 (issue #201), backend e web, su ramo `claude/201-coach-morning-run` (2027-01-01, non unito):** `POST /api/coach/morning` e `/api/coach/run` (bozze, niente salvato, solo amministratore). Limiti della corsa nel codice (niente ripetute o medio con infortunio non risolto; al massimo 1,2 volte la corsa più lunga di 28 giorni, minimo 30 min e 5 km): sono una nostra ipotesi, non verificata su fonti. Web: «Chiedi al coach» in «Routine del mattino» e «Corsa» (la bozza riempie il modulo; se è già scritto serve «Usa la proposta»; con «riposa» si salta la corsa di oggi). Test, lint e build web verdi in locale; non provato a video (390/320 px), su telefono né con Claude vero.

## Verificato nel ciclo 1
- Collaudo su ambiente di prova (dati inventati, 390 px): i difetti gravi e medi trovati sono corretti (scritture contemporanee, date e durata sbagliate, serie perse con «Sostituisci»). Revisione finale: nessun «blocca».
- Allenamento senza rete (backend e interfaccia spenti, `vite preview`): si inizia, si termina, resta in coda e arriva una volta sola.
- Pagine Piano, Infortuni, Schede e Archivio senza scorrimento orizzontale; dopo le cancellazioni si aggiornano (issue ui#37 chiusa).
- **Ghisa in uso aggiornato** il 2026-12-29: copia cifrata del database fatta, `docker compose up -d --build` con il `.env` vero, `/actuator/health` UP, migrazione da V14 a V15, pagine 200, `/api` senza accesso 401. Immagini precedenti salvate come `:precedente`.

## Non verificato / da fare
- **Ritorno alla versione precedente (#184):** provato nell’ambiente di prova con il codice (non con le immagini Docker), funziona. La versione precedente, con la chiave di Hevy, reimporta tutto dopo un azzeramento: dopo un azzeramento non tornare indietro con la chiave impostata.
- **#184:** attesa del coach e «Importa da Hevy» non provati a video, su iPhone, con Claude o Hevy veri.
- **Telefono:** niente provato su un iPhone vero (installazione, icona, uso senza rete, schermo acceso, vibrazione, tema scuro); Tailscale e service worker dietro nginx/Tailscale.
- **Accesso:** login Google vero, sessione scaduta vera, secondo utente vero, interfaccia per un utente ordinario su un telefono, login e CSRF dietro nginx (le scritture attraverso nginx sono verificate solo con il login spento).
- **Ciclo 1:** nessun giro PIT completo su `main` concluso (quello programmato del 2026-12-30 non risultava partito alle 09:00 UTC); ritorno all'immagine precedente non provato; allenamento di Ghisa e di Hevy insieme con dati veri.
- **Hevy vero:** paginazione ed eventi di modifica/cancellazione su più pagine; limiti di frequenza (429 mai visto).
- **Claude:** risposta nel contenitore, contesto del coach dal vivo con gli allenamenti di Ghisa, qualità sportiva delle proposte, principi di allenamento delle istruzioni (non verificati su fonti), termini d'uso per lanciare Claude Code da un'app.
- **Numeri:** soglie del riepilogo da tarare (ipotesi); Volume e 1RM contano solo le serie `normal` (ADR 0014); la Panoramica conta in «Serie» anche le altre.
- **Altro:** rilascio con tag `v*` non provato; linee guida basate solo su Ousterhout e Fowler (parziali); ADR 0001 e 0002 del workspace assenti; `mvnw` assente; repository `spring-commons` non creato (mancano account e chiave per Maven Central); copertura del catalogo `free-exercise-db`.

## In corso
- **2027-01-01, fase C seconda parte (#197, passaggio di fase), PR aperta:** dall'ultima settimana il banner in Oggi offre «Rimanda di una settimana» o «Cambia ora»; il coach prepara le schede della fase dopo e una sola conferma chiude la vecchia e ne archivia le schede (`POST /api/plan-start/after/{fase}`, solo amministratore; anche «Rimanda» è solo suo). Dopo il collaudo: a calendario spento le sedute passano alle schede nuove, il passaggio senza coach avvisa prima, «Rimanda» rispetta le 60 settimane, corretto un test che falliva a Capodanno (anno locale contro UTC). Verificati `mvn verify`, lint, test e build del web, giro in WebKit a 390 e 320 px sull'ambiente di prova con risposta di Claude simulata. Non provato con Claude vero, su iPhone vero né con il login acceso. Il banner resta solo per l'amministratore: aprire il passaggio di fase agli altri è una scelta di Alessio (ADR 0036).
- **2026-12-31, fase C prima parte (#197, ADR 0039 accettata dal PM, V24), PR #198 unita:** una conferma salva schede, fase e calendario (`POST /api/plan-start`); le settimane della fase contano dal primo allenamento; «Sposta» su una singola seduta in Settimana. Non provata con Claude vero, su iPhone vero né con il login acceso. Gli orari occupati non sono usati: l'intervista chiede solo giorni e ora di allenamento.
- **2026-12-31, fase B seconda fetta (#195, ADR 0038), PR aperta:** «Chiedi al coach» nell'intervista (obiettivo, giorni, durata, fastidi, cucina) per l'amministratore, consigli fissi con fonte per gli altri, `knowledge.json`, regole di motivazione nelle istruzioni del coach. Non provata con Claude vero, su iPhone vero né con il login acceso nel browser; l'app in uso non è aggiornata.
- **2027-01-01, installazione:** PR #196, #198 e #199 unite e installate sul Ghisa in uso (fino a V24, copie del database fatte, health UP, pagine 200): fasi B e C della #183 chiuse. Non provate con Claude vero né su iPhone. Dalla D si parte solo col sì di Alessio.
- **2026-12-31, installazione:** PR #189, #191 e #193 unite e installate sul Ghisa in uso (V22 → V23, copia del database fatta, health UP, pagine 200). Delle fasi della #183 restano: seconda fetta della B («Chiedi al coach» per schermata, fonti) e le fasi dalla C.
- **2026-12-31, icone (#192):** logo «pacco pesi col perno» (PR #191), icone proprie per le funzioni e logo col nome in testata (PR #193) (scelta di Alessio). Verificati lint, test e build del web e schermate sull'ambiente di prova; non provate su iPhone vero.
- **2026-12-31, fase B prima fetta (#186, ADR 0037, V23), PR #189 unita:** intervista del coach in `/guida/coach` (7 domande saltabili, bozza sul telefono, niente sul server prima di «Conferma»), nuovi campi nel profilo, in `/privacy` e nel contesto del coach. `mvn verify`, lint, test e build del web verdi in locale; giro in WebKit a 390 e 320 px sull'ambiente di prova, senza scorrimento orizzontale. Non provata su iPhone vero, con il login acceso nel browser né con Claude dal vivo. Dopo: «Chiedi al coach» per schermata e le fonti.
- **2026-12-31, fase A della #183 (#184), PR #185 unita e installata:** la sync programmata gira solo dopo un primo import a mano; attesa del coach visibile con «Riprova»; test di focus della settimana resi deterministici.
- **2026-12-31, fetta 0 della #175:** #174 corretto (#176), #172 installata, ripristino di una copia cifrata provato in un database usa e getta (con la password salvata sul PC, non con quella in KeePass).
- **2026-12-31, fetta 1, lasciare Hevy (#177, ADR 0036):** PR #178, #179, #180 **unite e installate** (V20 → V22, copie del database fatte, health UP): schede, piano, proposte e archivio in Ghisa, nessuna scrittura su Hevy, intervalli di ripetizioni conservati. L’importazione delle schede vere va premuta dal proprietario. Non provata su iPhone vero né con Claude e Hevy veri; ritorno all’immagine precedente non provato. La regola «Data rules» in `CLAUDE.md` è superata e va aggiornata. Restano i punti di #181.
- **2026-12-30, programma settimanale (issue #167, ADR 0033, V19)**, PR #169 **unita e installata** (V18 → V19, copia del database fatta, health UP): pagina `/piano/settimana`, routine del mattino, corsa a mano, recupero delle schede saltate, calendario e contesto del coach. Non provato su iPhone.
- **Issue #167, fetta 1 (con #164)**, PR #168 unita e installata il 2026-12-30: «Modifica» sui dati salvati, stati di salvataggio, avviso sui moduli non salvati, bozze sul telefono. Non provato su iPhone vero.
- **Issue #167, navigazione**, PR #170 **unita e installata** il 2026-12-30 (copia del database fatta, health UP): cinque voci uguali per tutti, nuovo «Oggi», «Chiedi» nell'intestazione (solo admin). Non provata su iPhone vero.
- **Issue #167, fetta 3 (ADR 0034, V20)**, PR #171 **unita e installata** il 2026-12-30 (V19 → V20, copia del database fatta, health UP): procedura guidata in 7 passi (`/guida`), orari di sveglia e pasti (anche al coach), «Ricomincia da zero» con esportazione completa. `mvn verify`, lint, test e build del web verdi; giro in WebKit a 390 e 320 px sull'ambiente di prova (senza scorrimento orizzontale). Non provata su iPhone vero (foglio di condivisione compreso), con il login acceso nel browser né con il coach dal vivo; l'azzeramento è stato provato solo con dati inventati.
- **Issue #167, fetta 4 (ADR 0035)**, PR #172 **unita e installata** (2026-12-31): dopo il salvataggio il foglio «Cambia anche questo» propone cosa adeguare. Il bug del passaggio di fase che archiviava una sola scheda (#174) è corretto (PR #176). Non provata su iPhone vero né con il coach dal vivo.
- Resta la fetta 5 della #167 (coach ai pasti).
- **Adeguamento al template (issue #159, ADR 0032), unito e installato il 2026-12-30:** un solo repository (#160), registrazione aperta con tetti e cancellazione dell'account (#162), controlli del template (#163), revisione grafica (#165). CI verde; revisione finale senza «blocca».
- **Ghisa in uso aggiornato** il 2026-12-30: copia cifrata del database fatta, immagini precedenti salvate come `:precedente`, `/actuator/health` UP, `/` e `/privacy` 200, `/api/me` senza accesso 401. Non provato: accesso con un vero account Google, iPhone, ritorno all'immagine precedente.
- **Prima di far entrare altre persone:** in `/privacy` mancano titolare e contatto, consenso per i dati sulla salute, tempi di conservazione (l’esportazione completa arriva con la fetta 3 della #167); gli utenti nuovi vedono i nomi del catalogo preso da Hevy (termini da verificare).
- Minori aperti: app-ghisa#151 (integratori), app-ghisa-ui#77 (modifica allenamento, moduli infortunio e piano).
- Sonar: 1 segnalazione aperta precedente (`NoteProposal.java`, S8786, regex lenta). L'interfaccia non ha un progetto Sonar.

## Decisioni in attesa di Alessio
- ADR 0024 (Proposta, issue #117): piano su Google Calendar (permesso, cifratura del token, cosa scrivere, app «Testing» o «In produzione»). Nessun codice.
- Notifica di fine recupero a schermo bloccato (Web Push): serve il sì di Alessio, perché Apple/Google ricevono indirizzo di iscrizione e orari; poi ADR.
- La cronologia pubblica dei due repository ha molti commit con l'indirizzo email personale come autore; i commit recenti usano il noreply. Toglierlo richiede di riscrivere la cronologia.
- ADR 0021: client OAuth e Tailscale, passi in `accesso-dal-cellulare.md` (stato non verificato da qui).
- La sync parte da `HevySyncController` invece che da `HevyApiController` (ADR 0008): confermare o accorpare.

## Per il coordinatore
- Nessuna richiesta.
