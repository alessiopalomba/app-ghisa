# ADR 0018 - Modifica delle schede da Ghisa, sempre allineata a Hevy

Stato: Accettata (2026-12-23) per le decisioni di Alessio; le scelte segnate "scelta di Claude" Alessio può cambiarle.

## Contesto

Alessio vuole modificare le schede da Ghisa e farle comparire su Hevy: in palestra usa l'app Hevy, a casa aggiorna il piano in Ghisa, e le due devono restare sempre allineate. Vuole anche che Claude, guardando come vanno gli allenamenti, gli suggerisca le modifiche, nella panoramica e all'apertura del sito, e che ogni cosa sia modificabile.

L'ADR 0015 ha già accettato la scrittura su Hevy solo dalla UI locale, con le sue salvaguardie (flag spento di default, anteprima delle differenze con conferma, versione precedente salvata, stop se `updated_at` è cambiato, mai delete). Questo ADR dice come funziona per le schede.

Fatti letti dalla specifica ufficiale di Hevy (`https://developers.hevy.com/openapi.json`, versione 0.0.1, scaricata il 2026-12-23):
- `PUT /v1/routines/{routineId}` con corpo `{"routine": {title, notes, folder_id, exercises[]}}` e risposta `{"routine": ...}`. Ogni esercizio ha `exercise_template_id`, `superset_id`, `rest_seconds`, `notes`, `pinned_notes[{content}]`, `sets[]`; ogni serie ha `type` (warmup, normal, failure, dropset), `weight_kg`, `reps`, `rep_range{start,end}`, `distance_meters`, `duration_seconds`, `custom_metric`.
- Non c'è un campo versione né `If-Match`: l'unico controllo contro le modifiche fatte altrove è il `updated_at` letto prima.
- `pinned_notes` "sostituisce tutte le note dell'esercizio"; `notes` viene ignorato se c'è `pinned_notes`.
- La lettura di una routine non restituisce le note della routine, e non dice cosa succede a `folder_id` o `notes` se si omettono nella scrittura.
- La specifica non dichiara limiti di frequenza.

Non verificato: se l'aggiornamento è una sostituzione completa (fonti di terzi dicono di sì: un campo omesso va perso), e cosa succede a cartella e note della routine se non si inviano. Si verificano sulla scheda di prova (sotto).

Verificato il 2026-12-23 su una scheda di prova creata da Ghisa (poi da cancellare a mano su Hevy): la creazione (`POST`) e la modifica (`PUT`: titolo, peso, nota di un esercizio) funzionano e i dati si vedono su Hevy (letti col connettore). Il `PUT` rifiuta con 400 «Expected object, received null» una serie senza fascia di ripetizioni se `rep_range` è `null`: in aggiornamento si manda un oggetto con `start` e `end` vuoti, in creazione `null` (accettato). Ancora non verificati: note e cartella della scheda dopo un `PUT` (non provato), sostituzione completa, limiti di frequenza.

## Opzioni

- **Hevy resta la fonte per le schede (scelta).** Ghisa modifica = scrive su Hevy, rilegge e salva. Nessuna copia che possa divergere.
- Copia nostra come fonte e sincronizzazione verso Hevy: due fonti, conflitti da risolvere; ha senso solo quando Ghisa sostituirà Hevy (ADR 0016, passo successivo).
- Inviare solo le differenze: l'API non lo permette.

## Decisione

1. **Flusso di modifica** (decisione di Alessio: modifica da Ghisa, tutto allineato). La UI legge `GET /api/routines/{id}` (vista completa dalla copia salvata, con `updatedAt`), l'utente modifica, la UI mostra le differenze, l'utente conferma, la UI manda `PUT /api/routines/{id}` con `expectedUpdatedAt`. Il backend: controlla il flag di scrittura; valida; rilegge la routine da Hevy; se `updated_at` è diverso risponde 409 e salva la versione di Hevy; scrive una riga di audit con la versione precedente e il corpo inviato; invia il PUT; salva la risposta di Hevy; restituisce la vista aggiornata.
2. **Allineamento nei due sensi.** Hevy → Ghisa: la sync già esistente (all'avvio e ogni 6 ore) più `POST /api/sync` per "Sincronizza ora" (scelta di Claude: lasciare 6 ore e aggiungere il pulsante; si può accorciare con `ghisa.sync.interval`, ma i limiti di frequenza di Hevy non sono dichiarati). Ghisa → Hevy: a ogni conferma.
3. **Cosa si invia.** Tutti i campi noti di ogni esercizio e serie (senza perdere `superset_id`, `rest_seconds`, `rep_range`, durata, distanza), le note come `pinned_notes`. Non si inviano `folder_id` né `notes` della routine, perché la lettura non li restituisce: se la prova mostra che si perdono, si cambia.
4. **Validazione** sul server (la UI non basta): titolo, numero di esercizi e serie, intervalli di peso, ripetizioni, recupero, durata e distanza, tipo di serie ammesso, esercizi che esistono tra i template salvati.
5. **Claude suggerisce, non scrive.** Una fetta successiva aggiunge una proposta strutturata di Claude (la stessa forma della richiesta di modifica): la UI la mostra come differenza e, se Alessio conferma, passa dallo stesso percorso con le stesse salvaguardie. Nella panoramica compare l'ultimo suggerimento salvato, con un pulsante per rigenerarlo (scelta di Claude: non parte da solo a ogni visita, per non attendere 10-60 secondi e non spendere a ogni apertura).
6. **Fette**, ognuna una PR con test: (A) backend di scrittura delle schede; (B) editor nella UI con anteprima e "Sincronizza ora"; (C) proposte di Claude e suggerimento nella panoramica; (D) allenamenti e misure.
7. **Prima scrittura reale solo su una scheda di prova** creata da Alessio in Hevy ("Ghisa prova"), con queste verifiche: note degli esercizi conservate, cartella invariata, note della scheda, `rep_range`, superset, serie di durata e distanza.

## Conseguenze

- La scrittura è spenta finché Alessio non imposta `ghisa.write.enabled=true` in locale. La sync su GitHub Actions non la attiva mai.
- Ogni scrittura lascia una riga in `hevy_write_audit` con la versione precedente: permette di ripristinare a mano. Il ripristino automatico non è costruito.
- La sostituzione completa può cancellare ciò che Ghisa non legge (campi nuovi di Hevy, note della scheda): per questo la prima prova è su una scheda inventata e la tabella di audit esiste.
- Le schede restano di Hevy: se Hevy cambia o chiude l'API, la modifica si ferma e la lettura salvata resta. Il modello di scheda nostro è il passo dell'ADR 0016 sull'indipendenza.
- Ogni fetta di scrittura passa da una revisione di sicurezza prima del merge (ADR 0015).
