# ADR 0020 - Programma a più giorni, piano annuale con fasi e scadenze, archivio

Stato: Accettata (2026-12-23) per le decisioni di Alessio; le scelte segnate "scelta di Claude" Alessio può cambiarle.

## Contesto

La proposta di Claude (ADR 0019) è una sola scheda, cioè un solo giorno. Alessio vuole:
- che Ghisa chieda quanti giorni a settimana si allena e proponga un allenamento per ogni giorno, con i gruppi muscolari divisi tra i giorni (con 3 giorni, 3 allenamenti);
- all'inizio un piano dell'anno diviso in fasi, "come suggeriscono i migliori body builder";
- le prime schede create con una scadenza e, alla scadenza, un avviso che lo porti a creare le schede della fase successiva;
- le vecchie schede spostate in archivio, senza perdere niente;
- una sezione nuova con il piano annuale.

## Decisione

Alessio ha scelto: l'archivio vale anche su Hevy (una cartella "Archivio"); l'archiviazione la fa lui a mano con un pulsante; il piano parte solo dai dati che Ghisa ha da Hevy; l'impostazione dell'anno la decide Claude in base alle risposte iniziali (obiettivo, giorni, durata).

1. **Programma = una scheda per giorno.** `POST /api/program-proposals` chiede giorni a settimana (da 1 a 6) e obiettivo; Claude restituisce un programma con un allenamento per giorno, gli esercizi abbinati ai template Hevy come in ADR 0019. La UI mostra tutti i giorni, l'utente li modifica e conferma una volta sola; Ghisa crea le schede su Hevy una alla volta con `POST /api/routines` (ogni creazione ha le salvaguardie dell'ADR 0019). Se una fallisce, le altre restano create e l'utente riprova solo quella. Titolo su Hevy: «Fase · Giorno k – nome» (scelta di Claude).
2. **Piano annuale.** Un piano ha nome, obiettivo, giorni a settimana, data di inizio e fasi in ordine. Ogni fase ha tipo (accumulo, intensificazione, scarico, rientro, altro), durata in settimane, date di inizio e fine calcolate di seguito, e le schede create per quella fase. `POST /api/plan-proposals` fa proporre a Claude le fasi dell'anno; l'impostazione la sceglie Claude e la spiega. Il piano è un dato nostro, nel database di Ghisa (migrazione V6), non su Hevy. I principi (accumulo di volume, blocco più pesante, scarico, fase di rientro dopo un infortunio) sono conoscenza generale di Claude e non sono verificati su una fonte: la UI lo dice, e nessun atleta è citato.
3. **Scadenza e avviso.** La data di fine della fase è la scadenza delle sue schede. "Oggi" mostra un segnale quando la fase attiva finisce entro 7 giorni o è già finita, e quando la prossima fase dovrebbe iniziare e non ha ancora schede: il segnale porta alla creazione delle schede della fase successiva, con tipo e durata già indicati dal piano. Ghisa non cambia niente da sola alla scadenza.
4. **Archivio.** Il pulsante "Archivia la fase" salva prima una copia completa di ogni scheda della fase (tabella `routine_archive`, V6), poi su Hevy crea se serve la cartella "Archivio" (`POST /v1/routine_folders`) e sposta ogni scheda con `PUT /v1/routines/{id}` impostando `folder_id`. Stesse salvaguardie di ogni scrittura: scrittura accesa, riga di audit prima dell'invio, un invio alla volta, mai cancellazioni. Una scheda è archiviata solo dopo che Hevy ha risposto: se lo spostamento fallisce resta attiva con la copia al sicuro, e si può rilanciare. Le schede archiviate spariscono dall'elenco delle attive e si vedono nella pagina Archivio.
5. **Storico.** Il piano considera solo i dati che Ghisa ha da Hevy, le misure e gli infortuni (scelta di Alessio). Oggi sono 5 allenamenti di novembre: il piano lo dice.

## Fatti letti dalla specifica di Hevy (2026-12-23)

`GET` e `POST /v1/routine_folders` (corpo `{"routine_folder": {"title"}}`, risposta con `id` numerico), `PUT /v1/routines/{id}` con `folder_id` numerico o nullo.

## Non verificato

- Cosa fa Hevy a note della scheda e cartella nel `PUT` che sposta una scheda: il corpo del `PUT` ripete titolo ed esercizi che Ghisa conosce, ma la lettura non restituisce le note della scheda, quindi uno spostamento potrebbe cancellarle. Lo spostamento reale va provato solo su "Ghisa prova".
- La qualità dei piani annuali di Claude con pochi dati.

## Conseguenze

- Più chiamate a Claude (una per programma e una per piano) e più scritture su Hevy: un programma da 4 giorni sono 4 creazioni, un'archiviazione sono N spostamenti.
- Il piano vive solo nel database di Ghisa: se il database si perde, si perde il piano (le schede restano su Hevy).
- La data di scadenza non ha effetto su Hevy: sulla app Hevy le schede non scadono.
