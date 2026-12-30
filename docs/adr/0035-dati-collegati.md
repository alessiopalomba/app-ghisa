# ADR 0035: dati collegati, «Cambia anche questo»

- Stato: Accettata dal PM (2026-12-30)
- Perché può accettarla il PM: l'ha chiesto il proprietario (issue #167, fetta 4) con la regola «propone, l'utente conferma»; usa solo dati propri, non costa nulla, non manda dati a servizi nuovi, non scrive su Hevy, nessuna migrazione.

## Contesto
Alcuni dati dipendono da altri ma sono scritti a mano (calorie, obiettivo settimanale, livello di attività, ora della routine del mattino, schede): dopo una modifica restano vecchi.

## Opzioni
1. Regole in un solo posto nel backend (`LinkedRules`), interrogate dopo il salvataggio.
2. Regole nell'interfaccia: la formula delle calorie andrebbe copiata.
3. Aggiornamento automatico alla scrittura: scartato, mai cambi silenziosi.

## Decisione
Opzione 1. Dopo un salvataggio l'interfaccia manda a `POST /api/linked-changes` com'erano i dati prima; non scrive nulla. «Aggiorna» (`/apply`) ricalcola la voce dai dati salvati e scrive solo se il valore è ancora quello mostrato.

| Cambia | Si propone (con «Aggiorna») | Si dice o si chiede al coach |
|---|---|---|
| Profilo | valori di calorie e macro scritti a mano; obiettivo settimanale del piano | calorie ricalcolate da sole (avviso); attrezzatura, obiettivo, minuti, giorni: coach |
| Obiettivo calorie | valori a mano lasciati invariati, se il calcolo si è mosso | |
| Programma settimanale | obiettivo settimanale del piano (giorni con scheda); giorni nel profilo e «quanto ti muovi» (giorni con scheda o corsa) | |
| Ora della sveglia | ora della routine del mattino (fino a 2 ore dopo la sveglia) | |
| Infortunio nuovo, riaperto, con muscoli diversi o risolto | | coach, con le schede che caricano la zona |
| Scheda propria eliminata | togliere le sue sessioni dal programma | |

- Si guarda solo ciò che il salvataggio ha mosso: un disallineamento vecchio non viene riproposto.
- «Quanto ti muovi»: 1-2 giorni poco attivo, 4-5 attivo, 6-7 molto attivo; a 3 vanno bene poco attivo e attivo. Un numero personalizzato o «lavoro fisico» non si tocca (regola nostra, non verificata).
- Coach: solo per l'amministratore; il pulsante apre la proposta con Claude che esiste già con la richiesta scritta, e Claude viene chiamato solo col suo pulsante. Gli altri vedono l'avviso.

## Conseguenze
- Lasciate fuori: misure corporee (arrivano dalla sincronizzazione, non da un salvataggio), orari dei pasti (nulla si calcola), routine del mattino, archiviazione di schede Hevy, infortunio eliminato, eliminazione del profilo, sedute prima della sveglia.
- Senza rete o se la richiesta fallisce non si propone nulla; «Lascia così» non viene ricordato.
- Le proposte di scheda e programma già esistenti, se confermate, creano su Hevy (ADR 0019): invariato.
