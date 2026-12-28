# ADR 0026: profilo atleta, memoria del coach e conversazioni salvate

- Stato: Accettata
- Data: 2026-12-28

## Contesto

Alessio vuole un coach che conosca a fondo, per la sola persona che ha fatto l'accesso, tutto ciò che riguarda palestra e salute. Oggi il contesto ha allenamenti, schede, piano, misure e infortuni; non sa obiettivi personali, esperienza, attrezzatura o preferenze, e la chat si perde alla chiusura della pagina. Sono dati nuovi, anche di salute, nel database.

## Opzioni

### Profilo atleta
1. Una riga per utente (`athlete_profile`) con campi fissi: obiettivo, anno di nascita, sesso, altezza, anni di allenamento, giorni e minuti disponibili, attrezzatura, note di salute, preferenze. Tutti facoltativi.
2. Un unico testo libero: più semplice, ma niente controlli e difficile da mostrare.

### Memoria del coach
1. Note brevi (`coach_memory`) che Claude propone dentro la risposta di chat (nessuna chiamata in più) e che si salvano solo con la tua conferma; elenco leggibile e cancellabile; al massimo 30 note di 200 caratteri.
2. Salvataggio automatico: nessun passaggio in più, ma finiscono in archivio cose sbagliate o che non volevi salvare.
3. Solo note scritte a mano.

### Conversazioni
1. Tabelle `conversation` e `chat_message`, con elenco, riapertura e cancellazione; a Claude vanno solo gli ultimi messaggi.
2. Solo la conversazione corrente: meno dati conservati.
3. Come oggi, nel browser.

## Proposta di Claude

Profilo 1, memoria 1, conversazioni 1, con cancellazione definitiva a richiesta e nessuna scadenza automatica.

## Decisione

Alessio, 2026-12-28: «mi piacciono i tuoi consigli, andiamo con quelli» (profilo 1, memoria 1, conversazioni 1).

## Conseguenze

- Migrazione `V12` (ed eventuali successive), tutte le tabelle con `user_id`; ogni utente legge e cancella solo i propri dati.
- Il contesto di Claude include profilo e note, subito dopo gli infortuni: circa 2.000 caratteri in più per richiesta al massimo.
- Profilo, note e messaggi sono dati di salute in chiaro nel database locale, come gli infortuni: chi ha accesso al PC o ai backup li legge. Non entrano in log, repository o test.
- Quello che entra nel contesto viene inviato ad Anthropic a ogni richiesta, come già oggi per gli infortuni.
