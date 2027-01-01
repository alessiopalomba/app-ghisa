# ADR 0042: catalogo esercizi di Ghisa, senza Hevy

- Stato: Accettata dal PM (2027-01-01)
- Perché può accettarla il PM: resta in `docs/visione.md` (ADR 0016), non costa nulla, nessun dato personale esce, la licenza del testo consente l'uso con attribuzione.

## Contesto
Chi non ha Hevy vedeva il catalogo preso da Hevy dall'amministratore (termini da verificare) e non aveva spiegazioni su come fare un esercizio (#206, #210).

## Opzioni
1. `free-exercise-db` (ADR 0016): le immagini hanno un copyright non chiarito (loro issue #13) e il testo non è in italiano.
2. `hasaneyldrm/exercises-dataset`: testo di 849 esercizi, italiano compreso, CC BY 4.0 (© MoveKit); video e immagini con sola licenza di valutazione.
3. Scrivere il catalogo a mano: troppo lavoro.

## Decisione
Opzione 2, **solo il testo** di `data/`, al commit `c461d622fa3788ce51f6ace7cfb3131d110ecdc7`.

- Niente `videos/`, `images/`, `previews/`: la licenza vieta l'uso in un'app. Animazioni: dopo, disegnate da noi.
- `scripts/build-catalog.py` controlla lo SHA-256 dei due file letti e genera `src/main/resources/catalog/exercises.json`, versionato: nessuna rete in build o a runtime.
- Testo adattato (titoli comuni corretti, campi tradotti nelle chiavi di Ghisa): attribuzione nella guida dell'esercizio e in `NOTICE`.
- Id `gx-<slug>`. Gli esercizi di Hevy restano per leggere lo storico; selezionabili solo quelli personalizzati.
- Salvando schede e allenamenti un id sconosciuto è rifiutato; quelli già salvati restano validi.
- Il coach abbina titoli e alias e riceve circa 100 esercizi base nello spazio libero del contesto.

## Conseguenze
- Chi ha Hevy non sceglie più i suoi esercizi standard: le schede nuove usano quelli di Ghisa. Per un centinaio di fondamentali `HevyLinks` porta in lettura l'id Hevy all'id `gx-` (allenamenti, schede, metriche, «l'ultima volta»): uno storico solo. Nessuna migrazione e i dati Hevy non cambiano; togliendo una riga torna l'id di Hevy, salvo nelle schede e negli allenamenti salvati nel frattempo.
- Collegati solo stesso movimento e stesso attrezzo; nel dubbio no (es. `Seated Row (Machine)`, `Romanian Deadlift (Dumbbell)`, alzate laterali ai cavi e alla macchina, versioni zavorrate, lat machine a presa stretta). Gli esercizi non collegati e quelli personalizzati restano con il loro id, quindi lo storico di quei movimenti resta diviso.
- Tipo di esercizio e muscoli sono ricavati con regole nostre: controllati a test solo sugli esercizi comuni.
- Aggiornare il catalogo significa cambiare commit e impronte nello script; un id sparito dal dataset resterebbe valido solo per chi l'ha già salvato.
