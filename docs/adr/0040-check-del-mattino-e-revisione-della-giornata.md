# ADR 0040: check del mattino e revisione della giornata

- Stato: Accettata dal PM (2027-01-01)
- Perché può accettarla il PM: adattare l'allenamento del giorno a come sta la persona rientra nel programma di `docs/visione.md` (fase D della #183, issue #201). I dati sulla salute sono il minimo che serve, si esportano, si cancellano e non finiscono nei log. Non costa nulla in più e non manda dati a servizi nuovi: il coach è quello che c'è già, solo per l'amministratore.

## Contesto
Il programma dice cosa fare oggi, ma non sa come sta la persona: dopo una notte corta o con i muscoli molto indolenziti conviene andare leggeri o riposare.

## Opzioni
1. Tre voti e una nota al giorno, regole fisse per il verdetto, coach facoltativo sopra le regole.
2. Solo il coach: scartata, non funziona per gli altri utenti né senza Claude, e il giudizio non è controllabile.
3. Dati da orologio o telefono (sonno, battito): scartata, servono servizi e permessi nuovi.

## Decisione
Opzione 1.

- Tabella `daily_check` (V25): utente, giorno, sonno, energia, dolori muscolari (1-5; per i dolori 5 = molto forti), nota facoltativa fino a 500 caratteri. Uno per giorno, mai nel futuro. È in esportazione, azzeramento, cancellazione dell'account e nei tetti per utente (5000).
- Verdetto (**ipotesi nostra, non verificata su fonti**), dal più prudente: RIPOSO se energia = 1, o dolori = 5, o sonno ≤ 2 ed energia ≤ 2; altrimenti LEGGERO se sonno ≤ 2, o energia ≤ 2, o dolori ≥ 4; altrimenti NORMALE. Si calcola a ogni lettura, non si salva.
- `POST /api/coach/today` (solo amministratore, sonnet, effort basso) propone un giudizio e dei cambi. Il codice garantisce: mai meno prudente delle regole fisse; solo sedute di oggi ancora da fare; salto, o spostamento entro i 7 giorni successivi che gli endpoint accettino; tutto il resto è scartato. Niente cambia finché la persona non tocca «Applica».
- Il coach riceve gli ultimi 7 check e il verdetto di oggi (ADR 0033, regola del contesto).
- Sul telefono il check passa dalla stessa coda degli allenamenti; il verdetto arriva dal backend, quindi senza rete si vede solo dopo l'invio.

## Conseguenze
- Le note sono testo libero sulla salute: vanno al coach insieme al resto del contesto dell'amministratore.
- I salti e gli spostamenti si annullano con i comandi di sempre (spostare indietro da «Settimana»).
- Le soglie andranno tarate con l'uso.
