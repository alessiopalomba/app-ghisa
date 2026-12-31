# ADR 0038: conoscenza con fonti e «Chiedi al coach» nell'intervista

- Stato: Accettata dal PM (2026-12-31)
- Perché può accettarla il PM: resta dentro la visione (il coach consiglia, l'utente conferma), non aggiunge dipendenze, costi fissi, permessi o servizi nuovi; a Claude va, per il solo amministratore, ciò che gli andava già con il profilo, solo prima (al tocco del pulsante invece che dopo «Conferma»). La pagina privacy lo dice.

## Contesto
Seconda fetta della fase B (#195): un consiglio sulle schermate dell'intervista (ADR 0037, che finora non chiamava Claude).

## Opzioni
1. Un file versionato nel backend, letto dal prompt e dall'interfaccia tramite API.
2. Lo stesso elenco copiato anche nel web: scartata, due copie da tenere uguali.
3. Tabella nel database con pagina di modifica: scartata, nessuno la modifica da app.

## Decisione
Opzione 1.
- `src/main/resources/knowledge.json`: per ogni principio la schermata, il testo, la fonte e l'indirizzo. Si aggiunge un principio solo dopo aver aperto la fonte e letto il passo.
- Fonti aperte il 2026-12-31: NHS (attività fisica per adulti, dolore articolare, mal di schiena), OMS (dieta sana), American College of Sports Medicine 2026 (riassunto su Europe PMC, PMID 41843416), Iversen 2021 (riassunto, PMID 34125411), Gardner, Lally e Wardle 2012 (PMC3505409). I testi sono parafrasi in italiano.
- Amministratore: `POST /api/interview/advice` (Sonnet, sforzo basso). Claude riceve profilo, cose da ricordare, orari, infortuni, piano e settimana, i principi di quella schermata e le risposte a schermo; non lo storico degli allenamenti. La risposta può proporre obiettivo (mai «Perdere grasso»), giorni e ora, o durata: cambiano solo se l'utente tocca «Usa la proposta». Niente viene salvato.
- Gli altri: i principi fissi della schermata, con il collegamento alla fonte, e nessuna chiamata a Claude.
- Le istruzioni del coach vietano colpe, obiettivi di dieta o peso oltre a quelli calcolati dall'app e diagnosi; per dolore, rapporto difficile con il cibo o umore basso rimandano a un professionista.
- I principi non entrano nel contesto della chat né delle altre richieste (costo).

## Conseguenze
- I test controllano che le regole siano nelle istruzioni, non che Claude le rispetti.
- Le fonti possono cambiare: non c'è un controllo automatico.
