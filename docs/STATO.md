# Stato del progetto app-ghisa

Ultimo aggiornamento: 2027-01-02 (PR #238, «Ben fatto!» per tutto il giorno; schema V26).
Leggono questo file: Alessio e l'assistente di progetto su claude.ai. Solo lo stato attuale e fatti verificati; le ipotesi sono marcate. La storia è in `stato-storico.md`.

## Fatto (su `main`)
- Sincronizzazione da Hevy (solo lettura, ADR 0036), metriche, API, web, login Google, piano annuale, schede proprie, allenamenti registrati in Ghisa anche senza rete, cibo, integratori, coach con Claude Code; tutto su Docker.
- Piano «coach personale» (#175): fasi A-D unite e installate (intervista, schede e calendario, check del mattino, proposte, resoconto, revisione settimanale, Salute di Apple con Comandi rapidi). La fase E parte solo col sì di Alessio.
- Catalogo di 849 esercizi (ADR 0042, PR #214) unito e installato.
- Riordino (#212, #213): web per funzionalità, stili divisi, pagine Cibo e Settimana divise (PR #221), pacchetti del backend per argomento, `backend/` e `deploy/` con `deploy/deploy.sh` (PR #219); installati. Il dettaglio è in `stato-storico.md`.
- 2027-01-01, installato sul Ghisa in uso (fino alla PR #226): dipendenze (#220, #161), «il coach» (#223), pagine divise (#224), programma di partenza (#225). Copie del database fatte, `deploy/deploy.sh`, health UP, `/`, `/privacy`, `/piano/settimana`, `/profilo`, `/guida` 200, `/api/me` senza accesso 401, nessun errore nei log. Non provato a video sul Ghisa in uso né su iPhone.
- 2027-01-01, «Prepara tutto» (#206, PR #228) unito e installato: passo 4 della guida con anteprima e una conferma (coach per l’amministratore, programma base per gli altri o se il coach fallisce). Collaudo, grafica e revisione fatti (ambiente di prova, WebKit 390 e 320 px; dopo le correzioni solo i controlli dello sviluppatore). Copia cifrata e del deploy fatte, health UP, `/`, `/guida/allenamento`, `/piano/settimana`, `/profilo`, `/guida` 200, `/api/me` senza accesso 401, nessun errore nei log. Non provati iPhone, coach vero, utente vero non amministratore.
- CI: su `main` obbligatori `build`, `docker`, `dependency-review`; PIT il lunedì mattina (cron) o a mano.
- 2027-01-01, allenamento spiegato (#206, PR #230) unito e installato, solo web: «Come si legge», consiglio sul primo peso, riga sul riscaldamento, domanda che nomina le serie senza peso, valori non più tagliati. Collaudo, grafica e revisione fatti (dopo le ultime correzioni solo i controlli dello sviluppatore e la CI; quality gate Sonar OK prima dell’ultimo commit di soli documenti). Copie del database fatte, health UP, `/`, `/privacy`, `/piano/settimana`, `/guida`, `/allenati` 200, `/api/me` senza accesso 401, nessun errore nei log. Non provato su iPhone né a video sul Ghisa in uso.

## Non verificato / da fare
- **Ritorno alla versione precedente (#184):** provato nell’ambiente di prova con il codice (non con le immagini Docker), funziona. La versione precedente, con la chiave di Hevy, reimporta tutto dopo un azzeramento: dopo un azzeramento non tornare indietro con la chiave impostata.
- **#184:** attesa del coach e «Importa da Hevy» non provati a video, su iPhone, con Claude o Hevy veri.
- **Telefono:** niente provato su un iPhone vero (installazione, icona, uso senza rete, schermo acceso, vibrazione, tema scuro); Tailscale e service worker dietro nginx/Tailscale.
- **Accesso:** login Google vero, sessione scaduta vera, secondo utente vero, interfaccia per un utente ordinario su un telefono, login e CSRF dietro nginx (le scritture attraverso nginx sono verificate solo con il login spento).
- **Ciclo 1:** nessun giro PIT completo su `main` concluso (quello programmato del 2026-12-30 non risultava partito alle 09:00 UTC); ritorno all'immagine precedente non provato; allenamento di Ghisa e di Hevy insieme con dati veri.
- **Hevy vero:** paginazione ed eventi di modifica/cancellazione su più pagine; limiti di frequenza (429 mai visto).
- **Claude:** risposta nel contenitore, contesto del coach dal vivo con gli allenamenti di Ghisa, qualità sportiva delle proposte, principi di allenamento delle istruzioni (non verificati su fonti), termini d'uso per lanciare Claude Code da un'app.
- **Numeri:** soglie del riepilogo da tarare (ipotesi); Volume e 1RM contano solo le serie `normal` (ADR 0014); la Panoramica conta in «Serie» anche le altre.
- **Altro:** rilascio con tag `v*` non provato; linee guida basate solo su Ousterhout e Fowler (parziali); ADR 0001 e 0002 del workspace assenti; `mvnw` assente; repository `spring-commons` non creato (mancano account e chiave per Maven Central).
- **Coach con Claude vero:** non provate intervista, fasi C e D, catalogo.
- **Dopo il riordino:** non provati ripristino e ritorno indietro di `deploy.sh` sul database vero; ritorno all’immagine precedente mai provato.
- **Prima di far entrare altre persone:** in `/privacy` mancano titolare e contatto, consenso per i dati sulla salute, tempi di conservazione; il catalogo preso da Hevy raggiunge anche i nuovi utenti (termini da verificare).
- **Minori aperti:** app-ghisa#151, app-ghisa-ui#77, #181. Sonar: 1 segnalazione (`NoteProposal.java`, S8786), ultima lettura non ripetuta oggi. Allenamento: per un esercizio di tipo sconosciuto non si chiede il peso mancante.

## In corso
- 2027-01-02, #206 «Ben fatto!» per tutto il giorno (PR #238): riepilogo salvato sul telefono, per account; nei giorni senza scheda «Inizia ora». Scritta da Codex (119.262 token); corretti qui un difetto che buttava l’allenamento se il telefono non salvava e due trovati dal collaudo. Collaudo a 390 px sull’ambiente di prova prima delle ultime due correzioni (dopo solo test e build). Limiti: vale per gli allenamenti chiusi da quel telefono (su un altro dispositivo «Inizia ora» può riproporre la scheda appena fatta). Non provato su iPhone.
- 2027-01-02, richiesta di Alessio: rivedere la UI di tutta l’app (troppo grossa e confusa). Fatta solo la bozza prima/dopo sull’ambiente di prova; nessun codice, in attesa del suo sì.
- 2027-01-01, #206 «chiedere una volta sola» (PR #234, unita e installata): obiettivo calorie preselezionato da quello detto nell’intervista (dimagrire → Definizione, massa → Massa, stare in forma → Mantenimento), piano a fasi e «Nuovo programma» partono da giorni e obiettivo del profilo; si cambiano, e un valore salvato vince. Restano chiesti: i mesi del piano (nessun dato da cui ricavarli) e «Quanto ti muovi» (non è la stessa domanda dei giorni di palestra). Il contesto del coach non cambia. Collaudo e grafica sull’ambiente di prova a 390 e 320 px; non provato su iPhone.
- 2027-01-01, #206 «cosa viene dopo» (PR #232, unita e installata: copie del database fatte, `deploy/deploy.sh`, health UP, `/`, `/privacy`, `/piano/settimana`, `/profilo`, `/guida` 200, `/api/me` senza accesso 401, nessun errore nel log del backend; note minori della revisione in #181; non provati iPhone, coach vero, utente non amministratore a video): il programma della settimana mostra la scheda che tocca davvero (rotazione, ADR 0033 invariata); giorno senza allenamento con il prossimo; dopo l’allenamento «Ben fatto!» con serie fatte, prossimo allenamento e, per l’amministratore, dove chiedere il commento; domande sull’infortunio solo se ce n’è uno aperto; `muscleGroups: [null]` risponde 400. Il contesto del coach non cambia (nessun dato nuovo). Non provato su iPhone.
- #206: restano gli altri difetti della prova da neofita. Di «Prepara tutto»: gli infortuni si mostrano ma non filtrano gli esercizi; gli attrezzi scritti solo a parole non contano; note a bassa priorità in #181.
- 2027-01-01, unite: «il coach» al posto di Claude nell'app (#223) e le pagine `Interview`, `LiveWorkoutPage`, `ProgramPage`, `DailyCheck` divise (#224, scritta da Codex, 169.832 token). Collaudo sull'ambiente di prova con coach finto, 390 e 320 px, un difetto trovato e corretto; revisione senza «blocca». Non provati Safari/iPhone, coach vero, utente non amministratore.
- `template-app`: web riordinato per funzionalità (template-app#12, scritta da Codex, 103.356 token; CI verde).
- 2027-01-02, #212: `LiveWorkoutSession` e `DailyReview` divisi (PR #236, unita e installata, scritta da Codex, 67.661 token; collaudo a 390 px senza differenze). Restano oltre 150 righe diversi file, tra cui `ProfilePage`, `SupplementsPage`, `TodayPlan` e `Interview`.
- 2027-01-02, installazione di #234-#236: copie del database fatte, `deploy/deploy.sh`, health UP, `/`, `/privacy`, `/cibo`, `/cibo/obiettivo`, `/piano`, `/piano/settimana`, `/allenati`, `/profilo`, `/guida` 200, `/api/me` e `/api/nutrition/eaten` senza accesso 401, nessun errore nel log del backend. Revisione senza «blocca». Non provato a video sul Ghisa in uso.
- Resta la fetta 5 della #167 (coach ai pasti, PR #173 in bozza).
- 2027-01-01, #206 «cibo senza scrivere le macro» (PR #235, unita e installata, ADR 0044): una sola ricerca su alimenti salvati, già mangiati (`GET /api/nutrition/eaten`, ultimi 60 giorni) e una tabella di 279 alimenti da USDA FoodData Central (CC0); poi grammi, anteprima, conferma; i valori a mano restano l’ultima scelta. Controllato un campione di 11 righe sull’API di USDA: uguali. Il contesto del coach non cambia. Provato sull’ambiente di prova con WebKit a 390, 320 e 1280 px; non su iPhone vero.

## Decisioni in attesa di Alessio
- ADR 0024 (Proposta, issue #117): piano su Google Calendar (permesso, cifratura del token, cosa scrivere, app «Testing» o «In produzione»). Nessun codice.
- Notifica di fine recupero a schermo bloccato (Web Push): serve il sì di Alessio, perché Apple/Google ricevono indirizzo di iscrizione e orari; poi ADR.
- La cronologia pubblica dei due repository ha molti commit con l'indirizzo email personale come autore; i commit recenti usano il noreply. Toglierlo richiede di riscrivere la cronologia.
- ADR 0021: client OAuth e Tailscale, passi in `accesso-dal-cellulare.md` (stato non verificato da qui).
- La sync parte da `HevySyncController` invece che da `HevyApiController` (ADR 0008): confermare o accorpare.

## Per il coordinatore
- Nessuna richiesta.
